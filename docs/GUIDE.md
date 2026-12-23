# Guia Wellmix no portal

## A regra que vale hoje

- **Quem usa**: os administradores, os logins do Well, a Maria Luiza e o Cesar Antonello (dono, 23/12/2026) (`canUseGuide`, `GUIDE_EMAILS` em `src/lib/guide/index.ts`), sempre pelo login de verdade. Fora da Gestão do projeto.
- **Balão** no canto de baixo da tela: um chat simples (seção 7), com a escolha do modelo (Opus, Sonnet ou Haiku 5.5, seção 7.1), que responde as dúvidas do dia a dia com a tela aberta, o menu e as Pendências de quem pergunta. **Arrasta** (seção 8): o botão a qualquer momento e o painel pelo cabeçalho, para clicar no que está embaixo; a posição fica no navegador e dois cliques no cabeçalho voltam ao canto.
- **Treinamento** (`/app/training`): o Guia completo (o artifact, pela ponte de `src/lib/guide/shim.ts`), com lições, cursos e "Verificar as fontes".
- **Base** em `src/lib/guide/knowledge` (documentação, cursos e manual da Plataforma), regerada por `scripts/guide/` (seção 9); a documentação foi refeita em 23/12/2026.
- **Prova final**: o Guia some da tela e a IA recusa com `exam_lock` (seção 3).

<!-- fim da regra -->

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
- os e-mails de `GUIDE_EMAILS`, hoje `marialuiza.wensel@wellmix.com.br` (Maria Luiza Wensel Fabricio) e, desde 23/12/2026, `cesar.antonello@wellmix.com.br` (Cesar Antonello).

Para abrir a mais gente, acrescente o e-mail em `GUIDE_EMAILS`; o teste `tests/unit/guide.test.ts` confere a lista.

A regra vale sempre pelo login de verdade (`getSessionUser`). Na visão por perfil, o administrador continua com o Guia.

Quem **ensina** o Guia (o "dono" do artifact), com "Está certo", "Corrigir" e as Lições, é só o administrador e os logins do Well (`isGuideOwner`). As lições valem para todos que usam o Guia quando quem ensina liga a opção nas Lições.

O Guia abre com o perfil já escolhido pelo papel do login (`guideProfileOf`): Administrador ou Well, Equipe, Fornecedor ou Despachante. A pessoa pode trocar.

## 2. Onde aparece

- **Balão** (`GuideBubble`, `src/components/guide-bubble.tsx`, no layout do portal). Fica no canto de baixo, à direita, acima das barras fixas de Salvar. Desde 16/12/2026 abre um chat simples (seção 7), não mais o Guia completo; o ícone de expandir no cabeçalho do chat abre o Guia completo noutra aba. No celular, o painel ocupa a tela. Sai da frente quando o painel de chat está aberto.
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

- `tests/unit/guide.test.ts`: quem usa e quem ensina, os caminhos do banco, a trava, o vigia na página do player, a junção das mensagens, a ponte, os textos e, no chat do balão, a busca, a linha de fontes, os links e a tela aberta pelo menu.
- `tests/e2e/guide.spec.ts`:
  - o chat do balão do administrador: sugestões, pergunta, "Fontes", fechar e abrir com a conversa, "Nova conversa";
  - a prova final, que fecha o balão e faz a IA recusar com `exam_lock`;
  - o Guia no Treinamento;
  - o operador fora da lista, que não vê o Guia e recebe 404/403.

## 7. Chat do balão (dono, 16/12/2026)

Pedido do dono: "o guia tem que poder responder perguntas de dia a dia dos usuários, e tem que ser mais clean o bubble a parte interna depois que abre, somente no bubble tem que ser simples como um chat comum tecnológico". Vale por cima da seção 2 para o balão; o Treinamento segue com o Guia completo.

**A tela** (`GuideChat`, `src/components/guide-chat.tsx`): cabeçalho com o nome, "Nova conversa", expandir (o Guia completo) e fechar; na primeira vez, a saudação com o nome e quatro sugestões ("O que eu tenho para fazer hoje?", "Como funciona esta tela?", "Tenho alguma pendência atrasada?", "Qual curso do Treinamento eu faço?"); as mensagens em balões; o campo que cresce com o texto (Enter envia, Shift+Enter quebra a linha). Cada resposta tem "Fontes (N)", que abre a lista dos trechos usados (com o link do curso quando é do Treinamento), e o copiar. A conversa fica na aba do navegador (`sessionStorage`), sem gravar no banco. Textos em `src/i18n/modules/guide.ts` (`guide.chat.*`), sem a tradução automática da tela (`data-no-translate`).

**Perguntas do dia a dia**: a rota `/api/guide/chat` (`src/app/api/guide/chat/route.ts`) manda à IA, junto com a pergunta:

- o contexto de quem pergunta, lido na hora (`guideContextFor`, `src/lib/services/guide-context.ts`): nome, papel, a tela aberta (o item do menu pelo endereço), os itens do menu que o login vê com o endereço, e as Pendências dele (total, atrasadas e as 12 mais urgentes com prazo e link, pela mesma regra do menu, `flowTasksFor`). Na visão por perfil, o perfil escolhido;
- os trechos da base achados para a pergunta (a mesma base do Guia completo, lida no servidor e com a busca BM25 em `src/lib/guide/search.ts`, `src/lib/services/guide-knowledge.ts`); com "qual curso eu faço", o catálogo do curso do papel entra junto;
- as lições do dono (correções), para quem ensina ou quando ele ligou "lições para todos" no Guia completo.

A IA pode buscar e ler mais trechos (`buscar` e `ler`, no servidor, até 4 rodadas), responde curto e com links para as telas do menu da pessoa, e termina com a linha `[[fontes: …]]`, que a rota tira do texto e vira a lista de fontes (`splitSources`, `src/lib/guide/chat.ts`). Links só para `/app…` ou `https` (`safeGuideHref`). A rota manda o andamento ("Procurando: …") e a resposta em linhas de JSON. Modelo: Sonnet 5.5, pela credencial da IA das Configurações.

O que o chat **não** vê: pedidos, valores, clientes e cadastros além das Pendências; ele diz em que tela encontrar. Mesmas travas do Guia: só quem usa o Guia (403) e nunca com a prova final aberta (423 `exam_lock`).

### 7.1 Modelo do chat (dono, 16/12/2026)

Pedido do dono: "o guia que fica no bubble temos que poder escolher o modelo de IA dele ok? e adicionar o haiku tbm".

- No rodapé do chat, ao lado do aviso, fica "Modelo:", com três opções: Opus 5.5 (mais preciso), Sonnet 5.5 (equilíbrio, o padrão) e Haiku 5.5 (mais rápido).
- A escolha fica no navegador (`localStorage`, chave `wm-guide-model`) e vale para as próximas perguntas.
- A rota recebe `model` (só os de `GUIDE_MODELS`) e usa esse modelo com a credencial da IA das Configurações.
- Cada resposta mostra, ao lado do copiar, o modelo que respondeu. Na Vercel sem o modelo, o gateway usa outro, e é esse que aparece.
- O Guia completo (Treinamento e o botão de expandir) já tinha o seletor "Modelo das respostas" com os mesmos três.

## 8. Balão arrastável (dono, 23/12/2026)

Pedido do dono: "o bubble chat dele tem que me permitir arrastar para caso eu queira clicar em algo abaixo dele".

- O botão redondo arrasta a qualquer momento (mouse ou dedo); um toque sem arrasto continua abrindo e fechando.
- Com o painel aberto, no computador, o painel arrasta pelo cabeçalho (fora dos botões). O botão e o painel andam juntos, pelo mesmo deslocamento.
- Nenhum dos dois sai da tela: o deslocamento é preso à borda (`clampGuideOffset`, `src/lib/guide/drag.ts`), também ao abrir o painel e ao mudar o tamanho da janela.
- A posição fica no navegador (`localStorage`, chave `wm-guide-pos`); dois cliques no cabeçalho voltam ao canto.
- No celular o painel ocupa a tela e não arrasta; só o botão anda.
- Peças: `useGuideDrag` em `src/components/guide-bubble.tsx`; `onDragStart`/`onDragReset` no cabeçalho do `GuideChat`.

## 9. Atualizar a base

- Documentação: `node scripts/guide/gerar-docs.mjs . <saída>/docs.json` e `gzip -9` para `src/lib/guide/knowledge/docs.json.gz` (feito em 23/12/2026, commit 69feb283c: 2.410 trechos).
- Cursos e manual da Plataforma: `scripts/guide/LEIA-ME.md`. Os cursos do Treinamento não mudaram desde 15/12/2026, então `treinamentos.json.gz` ficou como estava.
