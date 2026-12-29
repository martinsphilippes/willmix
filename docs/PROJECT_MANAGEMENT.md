# Gestão do projeto (Plataforma Wellmix v2 no portal)

## A regra que vale hoje

- Gestão do projeto (dono, 25/11/2026): a Plataforma Wellmix v2 (visão, quadro Kanban, mapa, roadmap e as outras abas) num iframe do portal, grupo do menu com uma subaba por aba (`/app/project-management/<aba>`), para todo administrador e os e-mails de `PROJECT_MANAGEMENT_EMAILS` (well@wellmix.com.br e well_wellmix@wellmix.com), fora do controle de telas; o quadro grava em `project_docs` pelas Server Actions (`actions/project-management.ts`) por uma ponte no lugar do `window.claude` (`src/lib/project-management/shim.ts`); HTML gerado por `scripts/project-management-html.mjs`. Cada item do checklist da história abre a sua atividade (dono, 02/12/2026, seção "Atividade de cada item do checklist"): descrição, responsável, prazo, horas, link, anexos, comentários e histórico próprios, gravados dentro do item em `etapas[]`. O Mapa voltou ao menu, abaixo de Projeto (Kanban) (dono, 14/12/2026, seção "Mapa no portal"): `/app/project-management/mapa`, com a aba "Passos no menu" (cada passo do Mapa e o item do menu lateral, `MAP_MENU` em `src/lib/project-management/map-menu.ts`; passo novo no mapa ou item novo no menu muda o de-para, o teste confere).

<!-- fim da regra -->

Pedido do dono, 25/11/2026: a Plataforma Wellmix v2 (o artifact do claude.ai
com a visão, o quadro Kanban, o mapa, o roadmap e as outras abas) aberta pelo
portal, só no login do Wellington (well@wellmix.com.br), sem mexer em mais
nada do portal. Ele edita o quadro (cria e move cards, aprova, pede ajuste,
comenta e anexa) com o login dele.

## Como funciona

- Menu: grupo **Gestão do projeto** no fim do menu lateral, só com
  **Projeto (Kanban)** (`/app/project-management/projeto`). Até 01/12/2026
  havia uma subaba por aba da plataforma; o dono pediu "deixar apenas a tela do
  Projeto (Kanban)" e "zerar a margem" para cobrir todo o espaço. Os
  endereços antigos (`PM_OLD_TABS`) levam ao quadro, e no iframe a plataforma
  abre sem o topo, o rodapé e as outras abas, sem a largura máxima e com o
  cabeçalho do quadro enxuto (`PM_EMBED_STYLE` em `shim.ts`).
- Acesso: todo login de administrador (dono, 25/11/2026, no mesmo dia) e os
  e-mails de `PROJECT_MANAGEMENT_EMAILS` (`src/lib/project-management/index.ts`:
  well@wellmix.com.br e well_wellmix@wellmix.com, o "Master Wellmix"),
  em `canSeeProjectManagement`. Fica fora do controle de telas (nenhuma
  função ou cargo abre); para os outros logins o menu não muda e os
  endereços respondem "não encontrado". Para liberar alguém que não é
  administrador, acrescentar o e-mail na lista.
- A plataforma roda num iframe (`/app/project-management/frame`, o HTML de
  `src/lib/project-management/plataforma-html.ts`), no layout da seção: trocar
  de aba pelo menu não recarrega a plataforma, e trocar de aba dentro dela
  muda o endereço e o menu.
- Dados: o artifact usava o banco do claude.ai (`window.claude.use("db")`).
  No portal, a ponte `src/lib/project-management/shim.ts` responde a essas
  chamadas e pede cada leitura e escrita à página por `postMessage`; a página
  chama as Server Actions de `src/app/app/actions/project-management.ts`
  (zod e o mesmo teste de acesso). Tabela `project_docs` (coleção
  `atividades`, `pessoas` ou `registros`, `docId` e `data` com o documento
  inteiro, id da linha `<coleção>.<docId>`). O quadro relê a cada 20 s e logo
  depois de cada escrita.
- Rolagem (bug de 01/12/2026: rolar o Kanban para o lado e ele voltar ao
  início): a releitura de 20 s só entrega a lista à plataforma quando ela
  mudou; o render do quadro passa a guardar e devolver a rolagem de cada área
  rolada da aba Projeto e da gaveta (`withPortalBridge` troca o
  `function render(){` do quadro, `PM_RENDER`, por um que chama
  `window.__wmKeepScroll` da ponte); e rolar para o lado no fim do quadro não
  aciona o gesto de voltar do navegador (`overscroll-behavior-x`). Se a versão
  nova do artifact mudar esse trecho do render, o teste da Gestão do projeto
  avisa.
- Estabilidade (bugs de 01/12/2026: o que se digitava na gaveta sumia e o
  quadro ficava "carregando" sem fim ou travado no erro):
  - a lista chega sempre na mesma ordem (por id), então a releitura de 20 s
    não redesenha nada quando nada mudou;
  - com qualquer campo da gaveta em uso, o redesenho que vem de fora só
    atualiza o histórico, e o texto do comentário, do item novo e do ajuste
    sobrevive ao redesenho;
  - a ponte só manda pedidos depois do "pronto" da página (`wmPmHello` →
    `wmPmReady`), reenvia o que ficou sem resposta a cada 8 s (menos o anexo)
    e desiste em 30 s; o erro de leitura some na próxima leitura boa;
  - versão nova do portal publicada com a página aberta (Server Action que não
    existe mais): a página recarrega sozinha, no máximo a cada 2 min.
- Recarga a cada 20 s que subia a tela (bug de 01/12/2026, achado no portal
  em modo memória com um registro de cada redesenho): a ponte relia as três
  coleções com `forEach(refresh)`, e o forEach passava a posição da coleção
  como `force`; "registros" e "pessoas" eram entregues sempre e redesenhavam o
  quadro e a gaveta. Agora a releitura só redesenha quando algo mudou, e a
  gaveta guarda a rolagem quando redesenha.
- Checklist: incluir, tirar, marcar e renomear item (o nome é editável na
  própria linha) gravam na hora, cada um com a sua linha no histórico; o
  Salvar também registra o que mudou no checklist.
- Autor do histórico: o login do portal (o nome vem de `users`).
- Anexos: guardados no armazenamento do portal; abrem por
  `/app/project-management/file?k=<chave>`, só para os mesmos logins e só
  chave que está nos anexos de alguma atividade.
- O botão "Editar" da plataforma (textos das abas) continua guardando só no
  navegador, como no artifact.
- Os textos de dentro da plataforma são só em português; o menu tem pt, en
  e zh (`src/i18n/modules/project-management.ts`).

## Mapa no portal (dono, 14/12/2026)

Pedido do dono: "pode colocar mais uma entrada no menu abaixo de Projeto
(Kanban) para o mapa ficar visível. E faça uma tela em uma aba que mapeie
cada step do Mapa ao Menu (sidebar)".

- Menu: **Gestão do projeto → Mapa** (`/app/project-management/mapa`), logo
  abaixo de Projeto (Kanban), para os mesmos logins (`PM_TABS`). O endereço
  antigo da aba Mapa, que levava ao quadro, volta a abrir o Mapa.
- A tela tem duas abas:
  - **Mapa**: a aba Mapa da Plataforma no mesmo iframe do quadro, aberta pelo
    "#mapa". O estilo do portal (`PM_EMBED_STYLE`) passou a mostrar só a seção
    aberta (`.active`), em vez de só o quadro, sem margem e sem o "Editar
    mapa": no portal a edição ficaria só no navegador de quem editou. O mapa
    muda no `plataforma.html` (seção "Mudar a plataforma"). "Tela cheia"
    funciona (`allowFullScreen` no iframe).
  - **Passos no menu** (`/app/project-management/mapa/menu`): uma linha por
    passo do Mapa, na ordem do mapa, com a etapa, o código, o nome, a
    situação na varredura do dono, o item do menu lateral em que o passo é
    feito ("Grupo › Item", com o link) e a nota. Embaixo, os itens do menu
    que nenhum passo do Mapa usa. O menu é o do administrador (todas as
    telas, `adminMenuItems`).
- Os passos vêm do próprio HTML da plataforma (`<script id="wm-data">`,
  `mapStages`); o de-para fica em `MAP_MENU`
  (`src/lib/project-management/map-menu.ts`). O teste
  `tests/unit/project-map-menu.test.ts` reprova passo do Mapa sem linha,
  linha de passo que não existe e endereço que não é item do menu: mudou o
  menu ou o mapa, o de-para muda junto.
- Nessa aba o quadro da plataforma fica montado e escondido (`ProjectFrame`,
  `useSelectedLayoutSegments`), para voltar ao Mapa sem recarregar.
- A "Situação no Mapa" não é calculada: é a etiqueta de cada passo nos dados
  do Mapa (`status` e `nota` no `wm-data` do `plataforma.html`), da
  varredura do dono. Os dados do Mapa no portal (revisão 23, 14/12/2026)
  são a cópia mais nova: a revisão 16 do repositório da apresentação
  (`attilasm/wellmix-presentation`, `data.json`, revisão do dono de 04/12)
  entrou só nos passos que ela mudou (P5, P5?, P11 e P15); o resto do
  portal (etapa Financeiro, B10? e B13 já atendidos) é mais novo que ela. O
  P15 ficou Atende porque a agenda do ensaio e da auditoria, o "a fazer" da
  revisão de 04/12, já está no portal (docs/CERTIFICATION.md, "Agenda da
  certificação"). O R4? (Conformidade do produto) ficou Atende pela
  decisão do dono de 14/12/2026: o fornecedor declara (R) e a Wellmix
  aprova (A), produto a produto, no relatório de inspeção
  (docs/INSPECTION_SHEET.md, seção 6); a trading passou a C. O B6 (Imagem de referência) ficou Atende pela
  decisão do dono do mesmo dia: a Wellmix faz a arte com IA fora do portal
  e põe o resultado na Seleção de itens (arte por SKU).

## Quadro por histórias (01/12/2026)

Pedido do dono: o quadro tinha 203 cartões soltos e ficou impossível de
acompanhar. Desde 01/12/2026:

- Cada cartão é uma **história** (uma entrega que o Well valida de uma vez),
  com um **checklist** (campo `etapas` da atividade: `{ t, ok, em, por }`).
  Os cartões antigos viraram itens, com o código PW-xxx no texto.
- Marcar ou desmarcar um item grava na hora, com quem e quando, e vai para o
  histórico. O cartão mostra a barra "x/y".
- Sem limite de cartões por coluna (dono, 01/12/2026: "pode colocar quantos
  quiser em qualquer das raias"; o limite de 3 em andamento durou uma hora).
- Só vai para **Em validação** com o checklist todo marcado. O Well aprova
  (Concluído) ou pede ajuste: volta para Em andamento com o ajuste como item
  novo do checklist.
- O quadro mostra só **Kanban**, **Lista** e **Visão do dono**.
- Cópia do quadro anterior no banco: `backup.project_docs_20261201` (antes da
  revisão de status) e `backup.project_docs_20261201b` (antes das histórias).

## Atividade de cada item do checklist (02/12/2026)

Pedido do dono: cada linha do checklist da história ganha um subitem, a
**atividade**, com informações parecidas com as da história, no nível dela.

- No checklist, cada linha tem o botão **Abrir** e, ao lado do nome, um resumo
  do que a atividade tem (responsável, prazo em vermelho se passou, 📝
  descrição, 💬 comentários, 📎 arquivos).
- A atividade abre na própria gaveta, com "← Voltar para a história": Feita
  (com quem e quando), nome, responsável, prazo, horas estimadas e realizadas,
  link "Ver funcionando", descrição, anexos, histórico próprio e comentário.
- "Salvar atividade" grava os campos; voltar ou fechar com algo alterado
  também grava. Marcar Feita, comentar e anexar gravam na hora. Tudo vai para
  o histórico da atividade e, com o prefixo `Atividade «nome» ·`, para o da
  história.
- Dados: dentro do próprio item, em `etapas[]` da atividade em
  `project_docs` (`id`, `descricao`, `responsavel`, `prazo`, `horasEst`,
  `horasReal`, `link`, `anexos`, `historico`), sem coluna nova. O item antigo
  sem `id` ganha um na primeira gravação. O Salvar da história mantém os
  comentários e anexos das atividades gravados por outra pessoa
  (`mergeItems`).
- Os anexos da atividade abrem pelo mesmo `/app/project-management/file`, que
  passou a aceitar a chave que está em `etapas[].anexos`.

## Mudar a plataforma

Desde 01/12/2026 o portal é a fonte da plataforma (o artifact do claude.ai
deixou de ser atualizado):

1. Editar `src/lib/project-management/plataforma.html`.
2. `node scripts/project-management-html.mjs` (regrava `plataforma-html.ts`;
   o teste da Gestão do projeto falha se os dois ficarem diferentes).
3. Testes e o PR de sempre.

Os dados do quadro não vão no HTML: ficam em `project_docs`. A carga inicial
(25/11/2026) veio do banco do artifact (atividades, pessoas e registros).

## Planilhas nos anexos (dono, 03/12/2026)

- "Adicionar arquivos" da atividade e do item do checklist aceita também
  planilhas (.xlsx, .xls, .xlsm, .ods e .csv), além de imagens, vídeos, PDF e
  texto, até 20 MB. Quando o navegador não informa o tipo, o portal deduz pela
  extensão (`pjGuessType`). Na aba Documentos, o filtro ganhou "Planilhas".
