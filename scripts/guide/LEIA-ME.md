# Guia Wellmix: como atualizar a base

A página lê três arquivos publicados junto com ela:

- `conhecimento/docs.json`: documentação do repositório `martinsphilippes/willmix` (docs/**/*.md), o índice do CLAUDE.md (o "mapa"), trechos do código de papéis, telas, funções, menu e marcos, e o histórico de commits.
- `conhecimento/treinamentos.json`: `{ geradoEm, cursos, chunks }`. `chunks` tem o texto dos cursos atuais do Treinamento do Portal (Boas-vindas pt e zh, Equipe: do Book à Consulta, Cadastrar produto, Fornecedor pt e zh, Despachante: Mesa do NCM): catálogo de cada curso e o mapa geral, narração por capítulo com o tempo no vídeo, pausas "Sua vez", passos da prática, quizzes dos módulos (só prática) e prova final com a resposta certa, e o guia rápido com o "Se der errado"; e, marcados `atual: false`, os 20 treinamentos por papel de 18/11/2026 (ids `trein-1811:…`, peso menor na busca; os de Fornecedor, Cadastro, Despachante e Gerente de produto como substituídos). `cursos` é a estrutura de cada curso (módulos, capítulos, perguntas) que o painel "Cursos" e a prática de quiz da página usam.
- `conhecimento/plataforma.json`: manual da Plataforma Wellmix (a original de 15/11 e a v2 com o quadro do projeto): abas, visões, cartão, fluxo Belgos faz e Well avalia, regras de contagem, fases, decisões e perguntas frequentes.

## Atualizar a documentação

Numa sessão do Claude Code com o repositório:

1. Ler `ferramentas/gerar-docs.mjs` desta página (Artifact read com `path`).
2. `node gerar-docs.mjs <pasta do repositório> docs.json`
3. Republicar a página no mesmo endereço, trocando só `conhecimento/docs.json`.

## Atualizar o manual da Plataforma Wellmix

1. Ler `ferramentas/plataforma-para-json.py` desta página e editar os trechos (`c("título", """texto""")`) com o que mudou na Plataforma v2.
2. `python3 plataforma-para-json.py` (grava o plataforma.json no caminho indicado no fim do arquivo; ajuste o caminho).
3. Republicar trocando só `conhecimento/plataforma.json`.

## Atualizar os treinamentos

1. Baixar `assets/dados.js` e `guia-rapido.html` de cada página de curso (a lista `CURSOS` no alto de `treinamentos-para-json.mjs`, com o endereço de cada uma) para `<pasta>/<slug>/`, e o `index.html` da página de entrada "Treinamento Wellmix" (https://claude.ai/artifact/6Pn4Gizi9gof8j7NFEe1P9), que traz o público e as etapas de cada curso.
2. `node treinamentos-para-json.mjs <pasta> treinamentos.json --hub <index.html da entrada> --antigos <treinamentos.json publicado>` (o `--antigos` carrega de novo os 20 treinamentos de 18/11 como versão anterior).
3. Curso novo: acrescentar em `CURSOS` (e em `QUEM`, quem recebe, pela docs/TRAINING.md seção 7.1) e, na página, em `PERFIS` e `SUGESTOES_PERFIL`.
4. Republicar trocando só `conhecimento/treinamentos.json` (e a página, se mudou).

## Papel de quem pergunta

A pessoa escolhe o papel na tela inicial ou no painel "Cursos" (guardado no navegador, `guia-perfil`). O papel entra nas instruções do Guia, sobe na busca os trechos do curso dele e troca as sugestões da tela inicial. "供应商" faz o Guia responder em chinês.

## Onde ficam as lições

No banco da própria página (capacidade `db`):

- `licoes/<id>`: `{tipo: "correcao" | "confirmacao", assunto, licao, resposta?, ativa, criadaEm, atualizadaEm, origem}`. Só o dono grava.
- `config/geral`: `{licoesParaTodos}`. Desligado, quem for liberado usa só a base.
- `data/users/<id>/indice` e `data/users/<id>/c-<conversa>`: as conversas de cada pessoa, privadas.

Republicar a página não apaga as lições. Excluir a página apaga.
