# Gestão do projeto (Plataforma Wellmix v2 no portal)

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
- Autor do histórico: o login do portal (o nome vem de `users`).
- Anexos: guardados no armazenamento do portal; abrem por
  `/app/project-management/file?k=<chave>`, só para os mesmos logins e só
  chave que está nos anexos de alguma atividade.
- O botão "Editar" da plataforma (textos das abas) continua guardando só no
  navegador, como no artifact.
- Os textos de dentro da plataforma são só em português; o menu tem pt, en
  e zh (`src/i18n/modules/project-management.ts`).

## Atualizar a plataforma

1. Publicar a versão nova do artifact e baixar o HTML dele.
2. `node scripts/project-management-html.mjs <arquivo.html>` (regrava
   `plataforma-html.ts`).
3. Testes (`tests/unit/project-management.test.ts` confere as abas e a ponte)
   e o PR de sempre.

Os dados do quadro não vão no HTML: ficam em `project_docs`. A carga inicial
(25/11/2026) veio do banco do artifact (atividades, pessoas e registros).
