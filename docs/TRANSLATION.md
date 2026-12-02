# Tradução automática da tela (dono, 02/12/2026)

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
   - No canto da tela, "Textos traduzidos automaticamente · Ver original"
     volta tudo ao original (e "Ver tradução" de novo).
   - **Caixa de texto** (o que a pessoa edita) guarda o valor original, para
     não gravar a tradução por engano; a tradução aparece no balão do mouse.
   - Fica de fora: código, números, datas, e-mails, links e o que tem
     `data-no-translate` ou `translate="no"`.
   - **Quem vê em português** (dono, 02/12/2026): só vai à tradução o que é
     claramente chinês (qualquer ideograma) ou inglês pelo palpite de palavras
     comuns (`wantsTranslation`). O português e o texto sem certeza ficam como
     estão, e uma tela toda em português não chama `/api/translate`. Limite
     aceito: texto curto em inglês sem palavras comuns ("Glass jug 1.5L") pode
     ficar em inglês para quem vê em português. Nos outros idiomas, o texto sem
     certeza continua indo (a IA decide).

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

## Ligar e desligar

- Configurações → IA e marketing → "Traduzir os textos da tela
  automaticamente" (`autoTranslateScreens`, padrão Sim).
- Só traduz com a IA de verdade (modo API, a mesma do chat). Com a IA em modo
  de exemplo (mock), a tela liga mas nada é traduzido; em modo manual, desliga.

## Limites conhecidos

- O primeiro a abrir uma tela com textos novos espera alguns segundos pela IA;
  os textos aparecem no original e trocam quando a tradução chega.
- Nomes próprios, marcas e códigos ficam como estão (regra do prompt).
- Documentos gerados (PDF, planilha exportada) não passam por esta tradução.
- O valor dentro das caixas de texto não é trocado (só o balão).

## Testes

`tests/unit/auto-translate.test.ts` (regras, molde, palpite do idioma, cache,
uma chamada à IA por texto e idioma, texto da interface) e
`tests/e2e/auto-translate.spec.ts` (inglês na tela, "Ver original", caixa de
texto com o valor original e o balão).
