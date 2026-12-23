# Tradução automática da tela (dono, 02/12/2026)

## A regra que vale hoje

- Tradução automática da tela (dono, 02/12/2026): todo texto digitado aparece no idioma de quem vê; o `AutoTranslate` (layout do portal) junta os textos da tela e pede a `/api/translate`, que traduz pela IA (só modo api) e guarda em `text_translations` pelo molde (números trocados por marcas; `src/lib/auto-translate.ts`, `src/lib/services/text-translation.ts`); texto da interface (`isUiText`) e o chat (`data-no-translate`, tradução própria) ficam de fora; caixa de texto guarda o valor e mostra a tradução no balão; "Ver original" no canto; chave `autoTranslateScreens` nas Configurações; modelo próprio da tradução (`aiTranslationModel`, padrão Haiku 5.5) e credencial opcional da IA cifrada nas Configurações (seção "Credencial e modelo da IA", `ai.credentials`, só escrita; sem ela, o AI Gateway da Vercel do projeto). Texto que não deve ser traduzido: `data-no-translate`.

<!-- fim da regra -->

Pedido do dono para o go-live: todo texto digitado no portal (mensagens, nome
e descrição de produto, observações, respostas, textos das planilhas dos
books) aparece no idioma de quem vê. O fornecedor que troca o idioma para
chinês vê tudo em chinês; a Wellmix vê em português o que o fornecedor
escreveu em chinês ou inglês.

## Como funciona

1. **Interface**: os textos do portal (botões, títulos, avisos) já vêm do
   dicionário de cada idioma (`src/i18n/modules`), como sempre.
2. **Mensagens do chat**: a tradução própria de sempre (docs/CHAT_IDENTITY.md,
   `src/lib/services/message-translation.ts`), com "Ver original" em cada
   mensagem. A tradução da tela pula o chat (`data-no-translate`).
3. **Todo o resto do que foi digitado**: o componente `AutoTranslate`
   (`src/components/auto-translate.tsx`, no layout do portal) percorre a tela,
   junta os textos que não estão no idioma de quem vê e pede a tradução à rota
   `/api/translate`. A tradução entra no lugar do texto, sem recarregar. O que
   muda depois (tabela filtrada, modal, outra página) é traduzido também.
   - Sem aviso na tela: o balão do canto ("Textos traduzidos automaticamente
     · Ver original") saiu a pedido do dono (07/12/2026), por atrapalhar o
     uso. O original de uma caixa de texto continua nela; o chat segue com o
     "Ver original" em cada mensagem.
   - **Caixa de texto** (o que a pessoa edita) guarda o valor original, para
     não gravar a tradução por engano; a tradução aparece no balão do mouse.
   - Fica de fora: código, números, datas, e-mails, links e o que tem
     `data-no-translate` ou `translate="no"`.
   - **Os três idiomas** (dono, 02/12/2026): todo texto escrito num idioma
     aparece nos outros dois. Vai à tradução tudo o que não está com certeza
     no idioma de quem vê (`wantsTranslation`), igual para português, inglês
     e chinês; sem certeza, a IA decide, e o "já está no idioma" fica
     guardado sem nova chamada. (A regra do PR 818, que deixava de mandar o
     texto sem certeza para quem vê em português, foi desfeita a pedido do
     dono no mesmo dia.)

## O servidor e o custo

- `src/lib/services/text-translation.ts`: cada texto vira um **molde** (os
  números trocados por marcas ⟦0⟧, ⟦1⟧…, `src/lib/auto-translate.ts`), para
  "Caixa com 24 peças" e "Caixa com 12 peças" serem uma tradução só.
- O molde é procurado na tabela `text_translations` (um registro por idioma de
  destino e molde). O que falta vai à IA em lotes (até 40 textos por chamada)
  e fica guardado: **cada texto é traduzido uma vez por idioma**; da segunda
  vez em diante sai do banco, para todos os logins.
- Texto da própria interface (igual a um valor do dicionário do idioma, com ou
  sem {valores}) é reconhecido no servidor e não vai à IA (`isUiText`).
- O navegador ainda guarda o que já recebeu na sessão da aba.
- Tradução que perde um número do texto não é aceita nem guardada.

## Credencial e modelo da IA (dono, 02/12/2026)

**Modelo.** A tradução (da tela e das conversas) usa o modelo próprio,
`aiTranslationModel`, padrão `claude-haiku-5-5`: o mais barato que traduz
bem. No AI Gateway da Vercel ele custa US$ 0,10 por milhão de tokens de
entrada e US$ 0,50 de saída, 1/20 do Sonnet 5.5 (US$ 2 e US$ 10). As outras
tarefas da IA (fotos, NCM, planilhas, marketing) continuam no `aiModel`.
Como cada texto é traduzido uma vez por idioma e guardado, o custo cai com o
uso. O "Testar a IA" das Configurações testa os dois modelos.

**Credencial.** Não é preciso colar chave: no ar, a IA vai pelo AI Gateway da
Vercel com o token do próprio projeto (OIDC), cobrado na conta da Vercel. Para
cobrar noutra conta, o administrador cola em Configurações → IA e marketing →
"Credencial da IA" uma chave da Anthropic (`sk-ant-…`, chamada direta) ou do
AI Gateway (`vck_…`). A chave:

- é cifrada com AES-256-GCM pela chave do servidor (a mesma das credenciais
  do Sankhya: `SANKHYA_ENCRYPTION_KEY` ou `SESSION_SECRET`) e fica na linha
  `ai.credentials` da tabela `settings` (`src/lib/services/ai-credential.ts`);
- nunca volta para a tela: só o provedor e os 4 últimos caracteres; o campo é
  só escrita, vazio mantém a gravada, e "Tirar a credencial gravada" apaga;
- não entra nas Configurações que vão para o navegador: `getSettings` só a
  prende ao objeto por um `WeakMap` (`src/lib/integrations/ai-credential-ref.ts`)
  e o adaptador a decifra na hora da chamada;
- só o administrador grava ou tira (registro em `audit_log`, sem o valor).

Ordem da credencial (`getAiAdapter`): `ANTHROPIC_API_KEY` do ambiente, a
gravada na tela, `AI_GATEWAY_API_KEY`, o token da Vercel. O selo "Credencial
em uso" mostra qual vale.

## Ligar e desligar

- Configurações → IA e marketing → "Traduzir os textos da tela
  automaticamente" (`autoTranslateScreens`, padrão Sim).
- Só traduz com a IA de verdade (modo API, a mesma do chat). Com a IA em modo
  de exemplo (mock), a tela liga mas nada é traduzido; em modo manual, desliga.

## Limites conhecidos

- O primeiro a abrir uma tela com textos novos espera alguns segundos pela IA;
  os textos aparecem no original e trocam quando a tradução chega.
- Nomes próprios, marcas e códigos ficam como estão (regra do prompt).

## Nunca para o idioma de quem escreveu (dono, 21/12/2026)

Regra do dono: nenhum texto inserido por uma pessoa é traduzido para o idioma
dela mesma, e nada que vem do Sankhya em qualquer cadastro é traduzido para o
português. Ex.: o usuário da Wellmix cadastra um produto com o nome em
inglês; o nome fica em inglês para quem vê em português (o fornecedor que vê
em chinês recebe a tradução).

- **O idioma de quem escreve** é o da empresa do login pelo país (o de saída
  de `allowedLocales`, docs/ARQUITETURA.md, "Idioma pelo país"): a equipe da
  Wellmix e o administrador, português; empresa da China, chinês (também
  quando ela escreve em inglês); empresa de outro país, inglês.
- **A marca**: cada texto gravado por uma pessoa (ação da tela com login, em
  qualquer tabela que não seja interna; `SKIP_TABLES`) ganha, depois da
  resposta, uma linha em `text_translations` com `model = "own"`,
  `same = true` e a chave `ownTextKey(idioma, texto)`
  (`src/lib/services/own-language.ts`, chamada pela `CachedStore` em
  `create`, `update` e `upsertMany`). Também dentro dos campos JSON (até 200
  textos por gravação). A palavra solta no formato de situação ou chave
  interna ("CANCELLED", "approved", "in_progress", `isInternalWord`) não
  ganha a marca: é o sistema que grava, não uma pessoa (21/12/2026). O ideograma não ganha a marca de quem escreve em
  português ou inglês: é o texto do fornecedor copiado pela Wellmix, que ela
  precisa ver traduzido.
- **Os cadastros do Sankhya** (parceiros, produtos, grupos, famílias,
  materiais, locais e condições de pagamento vindos do Sankhya) ganham a
  marca do português pela função do banco `own_language_refresh()`
  (`supabase/own-language-fn.sql`), todo dia às 08:23 UTC pelo pg_cron
  `wellmix-own-language`, depois da rodada diária.
- **Na tradução da tela**, a marca do idioma de quem vê é conferida antes de
  tudo: com ela, o texto fica como está, por cima de uma tradução já
  guardada. Os outros idiomas seguem traduzindo.
- A regra vale por texto, não por pessoa: o mesmo texto escrito por outra
  pessoa também fica sem tradução naquele idioma. A marca só pega o texto
  igual ao gravado (um nó da tela que junta o nome com outro texto vai à
  tradução como antes). A memória da aba mudou de chave (`wm-auto-tr3:`).

## Desempenho (21/12/2026)

- Os nomes dos cadastros (proteção dos nomes, abaixo) ficam guardados prontos
  em `settings`, chave `translation.partyNames`, com a contagem dos cadastros:
  a instância nova lê uma linha em vez dos ~33 mil cadastros (2 a 4 s); um
  cadastro novo muda a contagem e refaz a lista; refeita também a cada 6 h.
  Uma leitura por vez em cada instância.
- Queda de conexão no meio da leitura dos nomes ("terminated", visto em
  22/12/2026): até 3 tentativas; sem nenhuma e sem nomes guardados na
  instância, nenhum texto é traduzido naquela chamada (todos voltam como
  pendentes e a tela pede de novo), para nenhum nome ser traduzido.

## Nomes de pessoas e logins (dono, 10/12/2026)

O login "Well" aparecia como "Bem". Agora nome de pessoa e login nunca são
traduzidos, nem quando são uma palavra comum:

- O servidor conhece o nome e o e-mail de cada login (a parte antes do @
  também), lidos da tabela `users` e guardados por 10 minutos
  (`buildNameIndex`, `src/lib/auto-translate.ts`).
- Texto que é só o nome ou o login (com pontuação ou números em volta) fica
  como está, sem a IA e antes do cache, então a tradução antiga guardada
  ("Well" → "Bem") deixa de aparecer (`isOnlyNames`).
- Dentro de um texto, o nome vai à IA como marca (⟪0⟫, ⟪1⟫…) e volta igual;
  a tradução que perde a marca não vale (`protectNames`, `restoreNames`).
- O prompt da tela e o do chat dizem para nunca traduzir nome de pessoa nem
  de usuário.

### Nomes de empresas (dono, 10/12/2026)

Também os nomes das empresas ficam como estão: de cada cadastro (clientes e
parceiros, tabela `parties`), o nome fantasia, a razão social, o contato e o
grupo econômico entram no mesmo índice. O índice procura pela primeira
palavra de cada nome (aguenta os ~26 mil cadastros): nome de uma palavra só
compara com as maiúsculas como estão ("Well" não pega o "well" de um texto em
inglês); nome de duas palavras ou mais, sem diferenciar. A parte do e-mail
antes do @ só vale quando o texto é só ela.

- A memória da aba mudou de chave (`wm-auto-tr2:`), para esquecer as
  traduções antigas de nomes.
- Documentos gerados (PDF, planilha exportada) não passam por esta tradução.
- O valor dentro das caixas de texto não é trocado (só o balão).

## Testes

`tests/unit/own-language.test.ts` (a marca do idioma de quem escreveu), `tests/unit/auto-translate.test.ts` (regras, molde, palpite do idioma, cache,
uma chamada à IA por texto e idioma, texto da interface) e
`tests/e2e/auto-translate.spec.ts` (inglês na tela, sem o balão do canto, caixa de
texto com o valor original e o balão).
