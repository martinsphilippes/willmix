# Wellmix

Portal Operacional de Importações da Wellmix: do book do fornecedor na China à entrega no Brasil, com a equipe, os fornecedores e os parceiros no mesmo processo. O Sankhya continua sendo o ERP.

**Next.js 16** (App Router, Server Actions, TypeScript, Tailwind 4) na **Vercel**, com **Supabase** em produção e um modo de dados em memória para desenvolver e testar.

## Começando

```bash
nvm use            # Node 22
npm ci
npm run dev        # http://localhost:3000 (modo memória, dados em .data/)
```

Na primeira abertura de `/login`, o modo memória cria os dados e as contas de demonstração, listadas na própria tela.

## Scripts

| Script                              | O que faz                                                                        |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`                       | Servidor de desenvolvimento                                                      |
| `npm run build`                     | Build de produção (o mesmo da Vercel)                                            |
| `npm run lint`, `npm run typecheck` | ESLint; tipos de rota e TypeScript                                               |
| `npm test`                          | Testes unitários (vitest), com as regras de tela                                 |
| `npm run test:e2e`                  | Playwright no portal compilado (docs/AMBIENTE.md)                                |
| `npm run supabase:sql`              | Gera `supabase/schema.sql` a partir de `src/lib/db/schema.ts` (docs/SUPABASE.md) |

## Onde está cada coisa

| Pasta                     | Conteúdo                                                                  |
| ------------------------- | ------------------------------------------------------------------------- |
| `src/app/app`             | As telas do portal; `actions.ts` e `actions/` têm toda a escrita          |
| `src/app/api`             | Sessão, arquivos e os agendamentos (`jobs/`)                              |
| `src/components`          | As peças de tela padrão (docs/ARQUITETURA.md)                             |
| `src/lib`                 | Regras puras; `services/` com o banco; `db/schema.ts`, a fonte do esquema |
| `src/i18n/modules`        | Os textos em português, inglês e chinês                                   |
| `tests/unit`, `tests/e2e` | vitest e Playwright                                                       |
| `docs`                    | Um documento por assunto; `docs/historico` guarda o que não vale mais     |

## Documentação

Comece pelo [CLAUDE.md](CLAUDE.md) (regras fixas, nomes e o mapa dos documentos) e pelo [docs/SCOPE.md](docs/SCOPE.md) (o processo e os papéis).
