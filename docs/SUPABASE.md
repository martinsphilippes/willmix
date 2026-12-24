# Supabase

O banco, os arquivos e o login do portal desde 11/11/2026. Projeto **wellmix** (`rokbtrvkzllowyqzcauq`), São Paulo (`sa-east-1`).

**A regra que vale:**

- Todo PR que muda `src/lib/db/schema.ts` publica o esquema junto com a mescla ("Publicar o esquema", abaixo), só acrescentando.
- Coluna nova nasce sempre opcional: as linhas que já existem não têm o valor.
- Só há dois modos de dados: o Supabase (produção) e a memória (desenvolver e testar). A volta para o Appwrite saiu do portal em 24/12/2026.
- Apagar tabela, coluna ou dado de produção pede cópia antes (`backup_<assunto>_<data>`, fora do alcance do portal), o sim do dono e o registro na Auditoria (CLAUDE.md, "Um caminho só, dados preservados").

## Como o banco fica

- Uma tabela por tabela do `schema.ts`, com `id` (texto), `createdAt` e `updatedAt`; colunas com o nome do portal (camelCase entre aspas).
- Tipos: texto → `text`; int → `bigint`; float → `double precision`; bool → `boolean`; data → `timestamptz`; json → `jsonb`. Sem NOT NULL além do id (linhas antigas do Appwrite podem ter obrigatórias vazias).
- RLS ligado em todas as tabelas e nenhuma política: só o servidor, com a chave service_role, lê e grava. Toda escrita continua passando por Server Action com zod e papel.
- `next_number(chave)`: contador atômico (número de pedido e de solicitação), só para service_role.
- Arquivos: bucket privado `arquivos` (50 MB por arquivo, como no Appwrite). Chave `<32 hex>_<nome>_<extensão>` (letras, números, "_" e "-", até 64 caracteres: o mesmo formato que as ações conferem nos ids do Appwrite); o nome do arquivo volta da chave. Arquivo grande: o servidor gera um link assinado (`/storage/v1/object/upload/sign`) e o navegador sobe direto com PUT, sem o limite de 4 MB da Vercel; depois a ação só registra o documento, conferindo tamanho e tipo.
- Datas voltam em ISO com "Z" (igual ao modo memória).

## Publicar o esquema

1. No Supabase: Project Settings → Database → Connection string (URI, modo Session) do projeto wellmix, com a senha do banco.
2. No GitHub: Settings → Secrets and variables → Actions → New secret `SUPABASE_DB_URL` com essa URI (no ambiente production ou no repositório). Ninguém precisa colar a senha em chat.
3. Actions → "Publicar esquema Supabase" → Run workflow. Só adiciona; rodar de novo não muda nada.

**Sem a senha do banco (como é feito desde a virada):** migração só com o que falta, aplicada pela ferramenta do Supabase (`apply_migration`) no projeto `rokbtrvkzllowyqzcauq`:

1. Colunas que já existem: `select string_agg(table_name || '.' || column_name, ' ') from information_schema.columns where table_schema = 'public';` (salvar a saída num arquivo).
2. `node scripts/supabase-missing.ts colunas.txt`: imprime as tabelas, colunas e índices do `supabase/schema.sql` que faltam (tudo com "if not exists").
3. Aplicar essa saída como migração e conferir a contagem de colunas por tabela.

Fase 5b dos marcos (docs/MILESTONES.md, "Fase 5"): depois de publicar o esquema, os dados vão para os marcos pela tela Configurações → Resumos dos pedidos → "Migrar para os marcos" (em fatias, sem avisos). Para os itens, `node scripts/milestone-backfill-sql.ts` imprime um UPDATE revisado (não roda nada) para aplicar pela ferramenta do Supabase, se for mais rápido.

## Variáveis (Vercel)

- `SUPABASE_URL` (https://rokbtrvkzllowyqzcauq.supabase.co)
- `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API; secreta, só servidor)
- `DATA_MODE=supabase`: opcional na produção. Sem ela, a produção da Vercel usa o Supabase do mesmo jeito, e os previews e a máquina de quem desenvolve usam a memória (`dataMode`, `src/lib/env.ts`). Faltando a URL ou a chave, o portal para com o erro; não há outro banco para onde voltar.

## Login (Supabase Auth)

- `src/lib/auth/supabase-auth.ts`: conferir senha (`/auth/v1/token?grant_type=password`), criar e apagar conta (admin), mandar o link de senha (`/auth/v1/recover`) e gravar a nova senha com o token do link (`PUT /auth/v1/user`).
- Sessão: o mesmo cookie assinado do modo memória (`wm_session`, 7 dias). Segredo = `SESSION_SECRET`; sem ele, derivado da chave service_role (nunca o padrão de desenvolvimento). Conta desativada no portal perde o acesso na hora (a cada página o usuário é lido do banco).
- Acesso novo (Equipe/Parceiros): cria a conta no Supabase Auth com a senha que o admin definiu; se o cadastro do portal falhar, a conta é apagada.
- "Esqueci minha senha": `/login/forgot` manda o link; o link abre `/login/reset`, que lê o token (depois do "#", só no navegador) e grava a nova senha.

**Configuração no painel do Supabase** (Authentication):

1. URL Configuration → Site URL = endereço de produção do portal; Redirect URLs = `https://<endereço>/login/reset` (e o dos previews da Vercel, se quiser testar lá).
2. E-mails: o envio padrão do Supabase só entrega para membros da equipe do projeto e com limite baixo por hora. Para mandar o link a todos os usuários, configure um SMTP próprio (Authentication → Emails → SMTP Settings, ex.: Resend, SendGrid ou o e-mail da empresa).
3. Templates (opcional): o texto do e-mail de "Reset password" em português.

## Troca de senha e primeiro acesso

- **Trocar senha** (`/app/password`, `docs/ACCESS.md`): no Supabase, `supabaseChangePassword` confere a senha atual pelo próprio login (`/auth/v1/token`) e grava a nova com o token dessa conferência (`PUT /auth/v1/user`). `users.mustChangePassword` (senha provisória) vale igual nos dois modos.
- **Login master** (`well_wellmix@wellmix.com`, administrador): na virada cada usuário define a senha pelo link recebido por e-mail, então esse endereço precisa ser uma caixa de e-mail que alguém lê, ou a conta precisa ser criada à mão no Supabase.

## Histórico: a troca do Appwrite (11/11/2026)

| #   | Etapa                                                                                                                                                                                                                                                                               | Situação |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | Banco: `SupabaseStore` (PostgREST + Storage, chave service_role) e esquema gerado do `schema.ts` (`supabase/schema.sql`, `npm run supabase:sql`), com o botão "Publicar esquema Supabase"                                                                                           | feito    |
| 2   | Arquivos: envio direto do navegador ao Supabase Storage por link assinado (`createSignedUpload`, PUT com progresso); chave no formato dos ids do Appwrite, então as ações não mudam                                                                                                 | feito    |
| 3   | Login pelo Supabase Auth: o Supabase confere a senha, a sessão é o cookie assinado do portal; acesso novo cria a conta no Auth; "Esqueci minha senha" (/login/forgot) e "Definir nova senha" (/login/reset)                                                                         | feito    |
| 4   | Cópia Appwrite → Supabase na tela Configurações → Supabase (`src/lib/services/supabase-copy.ts`): tabelas com o mesmo id e datas, arquivos com a mesma chave e as contas no Supabase Auth; lotes de ~40 s com "Rodar até o fim"; "Recomeçar do zero" esvazia as tabelas do Supabase | feito    |
| 5   | Virada: `DATA_MODE=supabase` na Vercel (11/11/2026). A cópia do Appwrite não rodou (cota de leituras do Appwrite esgotada): o Supabase começou sem os dados antigos                                                                                                                 | feito    |

A tela da cópia (`/app/settings/supabase`, passo 4) saiu em 21/12/2026, e o endereço leva às Configurações. A volta para o Appwrite, o código dele, os scripts e as duas Actions ("Publicar esquema Appwrite" e "Criar login de administrador") saíram em 24/12/2026 (docs/LIMPEZA_GO_LIVE.md, seção 0.1). O que o Appwrite guardava continua lá, sem uso.
