# Ambiente

## Conexões

| Serviço  | Estado                 | Observações                                                                                                           |
| -------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| GitHub   | conectado              | `martinsphilippes/willmix`. CI em `.github/workflows/ci.yml`.                                                         |
| Vercel   | conectado              | Projeto `wellmix`, time `martinsphilippes`, região `gru1` (São Paulo, a mesma do Supabase). Deploy por push.          |
| Supabase | conectado, em produção | Projeto `rokbtrvkzllowyqzcauq`, São Paulo (`sa-east-1`). Banco, arquivos e login desde 11/11/2026 (docs/SUPABASE.md). |
| Appwrite | fora do portal         | Parado desde 11/11/2026; o código dele saiu em 24/12/2026 (docs/historico/APPWRITE.md).                               |

## Modos de dados

- `supabase`: produção (o padrão na produção da Vercel). Exige `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.
- `memory`: o padrão em todo o resto (desenvolvimento, testes, previews). JSON em `.data/` (ou `/tmp/wellmix-data` na Vercel, efêmero). Seed automático no primeiro `/login`. `DATA_MODE` força um dos dois (`dataMode`, `src/lib/env.ts`).
- IA: na Vercel usa o AI Gateway com o token OIDC do projeto, sem chave. Opcionais: `AI_GATEWAY_API_KEY` ou `ANTHROPIC_API_KEY` (prioridade). Fora da Vercel e sem chave, modo manual. Configurações → Testar IA confirma.
- IA de imagem (referências da escolha do grupo, docs/SUPPLIER_REQUESTS.md): `OPENAI_API_KEY` (só servidor). Sem ela, os prompts ficam gravados e nada é gerado.

## Variáveis de ambiente

Fonte única: `.env.example`. As mesmas chaves em `.env.local`, na Vercel (Production e Preview) e no ambiente cloud do Claude Code. No ambiente cloud, use o formato `CHAVE=valor`, uma por linha, com os valores reais (não os textos de exemplo). Variáveis são lidas na inicialização: depois de alterar, abra nova sessão.

## Testes

```bash
npm test                                   # vitest
PW_CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e   # Playwright (na sessão cloud; local não precisa da variável)
```

O E2E compila o portal (`next build`, cerca de 1 minuto) e sobe a versão compilada (`next start`) em `localhost:3100`, em modo memória com `DATA_DIR=.data-e2e`. Antes ele subia o `next dev`, e a suíte inteira passava de 12 GB de memória: o compilador do modo de desenvolvimento guarda cada tela compilada, e a sessão derrubava o servidor no meio do caminho principal. Compilado, fica abaixo de 1 GB, roda mais rápido e testa o mesmo código que vai para a Vercel (medição de 14/11/2026). `E2E_DEV=1 npm run test:e2e` volta ao `next dev`, com recarga automática, para depurar. Não deixe outro servidor ocupando a porta 3100; o `next start` aparece na lista de processos como `next-server`.

## Limitações conhecidas da sessão cloud

- `api.vercel.com` bloqueado: o Vercel CLI não funciona; use o conector ou push no GitHub.
- O servidor de desenvolvimento é lento na sessão cloud: o cenário principal do E2E leva cerca de 2,5 minutos. O limite padrão por teste é de 5 minutos (`playwright.config.ts`); antes era 90 s e estourava sem nenhuma conferência falhar. `E2E_TIMEOUT` muda o limite quando preciso.

## Nomenclatura

O nome oficial é **Wellmix** (empresa, portal e equipe). Ocorrências de `willmix` que permanecem por compatibilidade com recursos já provisionados:

| Onde                                   | Motivo                                                                                                                                                                                                      |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repositório `martinsphilippes/willmix` | Nome no GitHub. Renomear é decisão do dono do repositório (GitHub redireciona o antigo).                                                                                                                    |
| Domínio `willmix.vercel.app`           | Endereço antigo: redireciona (308) para `portal-wellmix.vercel.app`, o endereço principal (`next.config.ts`). `wellmix.vercel.app` pertence a outra conta. Branch de produção na Vercel deve ser `wellmix`. |

## Build na Vercel sem cache (21/11/2026)

`VERCEL_FORCE_NO_BUILD_CACHE=1` nas variáveis do projeto `wellmix` na Vercel, em Production e em Preview (autorização do dono, 21/11/2026).

- **Por quê**: nesse dia, todo build que restaurava o cache do deploy anterior travava em "Creating an optimized production build" (Next 16.3.6 com Turbopack, Node 26 na Vercel) até o limite de 45 minutos, com ou sem o código novo. Como a Vercel faz um build por vez, cada um travado segurava a fila, inclusive a produção. Sem cache, o mesmo commit compila em cerca de 50 s.
- **Custo**: cada deploy compila do zero, alguns minutos a mais que com cache.
- **Para voltar ao cache** (decisão do dono): apagar a variável nas duas (Production e Preview) e conferir no log do próximo deploy que "Restored build cache" vem seguido de "Compiled successfully" em segundos. Se travar de novo, recolocar.
- **Sinal do problema**: deploy em "Building" com a última linha do log em "Creating an optimized production build ..." por mais de 2 a 3 minutos (o normal com cache é ~16 s). Cancelar e refazer o deploy sem cache.

## Desempenho

- O servidor roda em `gru1` (São Paulo), ao lado do banco (Supabase `sa-east-1`) e do Sankhya. Regra: **a região da Vercel (`vercel.json`) acompanha a do banco**. Até 12/11/2026 ficou em `fra1` (era a região do Appwrite) depois da virada para o Supabase: 299 mil de 300 mil consultas num dia entraram pelo Cloudflare de Frankfurt e nenhuma levou menos de ~150 ms (um insert de uma linha, 150 ms; 10 itens de nota do Sankhya, 27 s). Conferir nos logs do Supabase (`edge_logs`, campo `request.cf.colo`): deve aparecer GRU, não FRA.
- Leituras repetidas na mesma requisição saem uma vez só (`src/lib/db/cached-store.ts`; qualquer escrita limpa). O `cache` vem sempre de `src/lib/request-cache.ts`, nunca direto do React: o do React só guarda enquanto a página é desenhada. Endereço (`route.ts`) só de leitura e com muitos serviços responde dentro de `withRequestCache`, como `/api/menu/badges` (dono, 24/12/2026); ação e rotina, que gravam no caminho, não. Teste: `tests/unit/request-cache.test.ts`. `DB_TRACE=1` registra cada consulta com o tempo; `DB_CACHE=0` desliga a memorização.
- O que a lista não mostra não sai do banco: os pedidos ocultos da carga do Sankhya são tirados na consulta, não depois de ler (dono, 24/12/2026; docs/SANKHYA_INTEGRACAO.md, 9.8). Vale o mesmo para regra nova que esconda linhas: vai no filtro do banco (`src/lib/db/supabase-store.ts`) e no do modo memória.
- Fotos e arquivos (`/api/files`) ficam 1 h no navegador (`private`); versão nova é documento novo.
- Páginas pesadas buscam em lote e em paralelo (pendências, pedido, início do cliente, Control Tower). Filtro com mais de 100 valores vira consultas paralelas.
- Barra de progresso no topo na hora do clique em qualquer link (`navigation-progress.tsx`); sem `loading.tsx`, para as páginas manterem o 404 do isolamento.
- Medição local contra o banco real: build com `set -a && . ./.env.local && set +a`.
