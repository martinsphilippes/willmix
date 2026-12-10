# Aplicativo (PWA)

Pedido do dono (10/11/2026): o portal inteiro funciona como aplicativo instalável e responsivo em notebook, MacBook, iPad, iPhone e Galaxy.

## 1. O que o usuário ganha

- **Instalar**: o portal vira um ícone na tela inicial/Dock e abre em janela própria, sem a barra do navegador.
  - Chrome/Edge (notebook Windows, Galaxy, MacBook com Chrome): convite com o botão "Instalar" na tela de início, ou o ícone de instalar na barra de endereço.
  - iPhone e iPad (Safari): Compartilhar → "Adicionar à Tela de Início". O convite mostra esse caminho (a Apple não permite botão).
  - MacBook (Safari): menu Arquivo → "Adicionar ao Dock".
- **Atalhos do ícone** (toque longo no celular, clique direito no computador): Minhas pendências, Pedidos, Notificações.
- **Sem conexão**: em vez do erro do navegador, a tela "Sem conexão com a internet" com "Tentar de novo"; volta sozinha quando a rede retorna.
- **Abre mais rápido**: os arquivos do aplicativo (código e ícones) ficam guardados no aparelho.

## 2. O que não faz (de propósito)

- **Não funciona offline para dados**: pedidos, pendências e arquivos vêm sempre do servidor, com a sessão conferida. O service worker nunca guarda páginas, respostas de API nem arquivos do portal (aparelho compartilhado ou perdido não expõe dado de cliente/fornecedor).
- **Sem notificação push** por enquanto (ver Melhorias).

## 3. Como está montado

| Peça                                                   | Onde                                                    |
| ------------------------------------------------------ | ------------------------------------------------------- |
| Manifesto (nome, ícones, cor, atalhos, janela própria) | `src/app/manifest.ts`                                   |
| Service worker (arquivos públicos + tela sem conexão)  | `public/sw.js`                                          |
| Tela sem conexão (estática, pt/en/zh)                  | `public/offline.html`                                   |
| Registro do service worker e convite para instalar     | `src/components/pwa-install.tsx` (no layout raiz)       |
| Cabeçalhos do `sw.js` (sem cache, escopo `/`)          | `next.config.ts`                                        |
| Tela toda, margens seguras e ajustes de toque          | `src/app/layout.tsx` (viewport) e `src/app/globals.css` |
| Textos                                                 | `src/i18n/modules/intro.ts` (`pwa.install.*`)           |

Regras:

- O service worker só é registrado em produção (em desenvolvimento ele guardaria arquivos que mudam a cada alteração; o E2E roda sem ele).
- O convite aparece só na tela de início (`/app`), nunca no login (cobriria o botão "Entrar" no celular) nem no meio de um formulário. "Agora não" esconde por 30 dias; instalado, não aparece mais.
- Mudou o `sw.js`: troque `VERSION` para os aparelhos descartarem o que guardaram.

## 4. Responsividade

- Todas as telas de lista e as telas de detalhe (pedido, ficha de compra, documento do pedido, solicitação, cotação, briefing, produto, fornecedor, cliente, vitrine) foram medidas em 375 px (iPhone), 412 px (Galaxy), 820 px (iPad) e 1280 px (notebook): nenhuma estoura para os lados. Tabelas largas rolam dentro do próprio quadro.
- Corrigido nesta entrega: a tabela de blocos da ficha de compra estourava a página no celular.
- iPhone/iPad: campos usam letra de 16 px (o Safari dava zoom ao tocar em campo menor); o conteúdo respeita o recorte da câmera e a barra de início.
- Menu lateral fixo abaixo do cabeçalho (dono, 14/11/2026): no iPad, no fim da página, a margem da barra de início (`env(safe-area-inset-bottom)` no `body`) empurrava a barra, que era "sticky", e o botão de recolher ficava em parte embaixo do cabeçalho. Fixa, com o espaço dela reservado na linha, a barra não sobe; o pé dela respeita a barra de início e a lateral respeita o recorte da câmera (celular deitado). Medido em 1440 × 900, iPad em pé (834 × 1194) e deitado (1194 × 834) e celular deitado (844 × 390); no celular em pé o menu abre pelo botão do cabeçalho.

## 5. Como testar

1. Abra o portal no aparelho e instale (seção 1).
2. Abra pelo ícone: deve abrir sem a barra do navegador, já em "Início".
3. Ative o modo avião e toque num link: aparece "Sem conexão com a internet"; desative e a tela volta.
4. Toque longo no ícone (ou clique direito): os três atalhos.

## 6. Melhorias futuras

- Notificação push (pendência nova, mensagem) para quem instalou.
- Fotos tiradas sem rede na fábrica, enviadas quando a conexão voltar.
- Telas de abertura (splash) próprias para iPhone/iPad.

## 7. Abas dentro do portal instalado (dono, 10/12/2026)

Pedido do dono: aberto pelo ícone da tela de início, o portal fica numa janela sem a barra do navegador e perde as abas para ver dois lugares em paralelo.

- **Abrir**: no aplicativo instalado, Ctrl + clique (⌘ + clique no Mac) ou o botão do meio do mouse num link do portal abre a tela numa aba na barra vermelha, à direita de "Portal" e antes de "Visão". Como no navegador, a aba nasce em segundo plano; com Shift junto, já abre à vista. O mesmo clique dentro de uma aba abre outra.
- **Usar**: a primeira aba ("Principal", com o título da tela) é a janela de sempre; cada outra aba tem o seu menu e a sua tela, e trocar de aba não perde o que está aberto em cada uma (filtros, rolagem, formulário). Navegar pela janela principal (logo, sino, mensagens) volta para ela.
- **Fechar**: o "×" na ponta direita da aba ou o botão do meio sobre ela. O clique em qualquer ponto da aba (fora do "×") a abre. Até 8 abas além da principal; recarregar a janela mantém as abas (por janela, `sessionStorage`).
- **Também em tela cheia** (dono, 10/12/2026): a janela do aplicativo em tela cheia continua com as abas; antes, o ⌘ + clique ia para o navegador (em tela cheia o modo da janela é `fullscreen`, não `standalone`; `APP_DISPLAY_MODES`).
- **No navegador comum nada muda**: o próprio navegador abre a aba (no navegador em tela cheia, F11, as abas do portal também valem, porque ali não há barra de abas à vista).
- Só telas do portal (`/app…`) abrem numa aba; arquivos, planilhas, PDFs e sites de fora seguem como antes.

Como está montado: cada aba é o portal num quadro (iframe) da mesma origem; o script `TAB_BOOT` do `<head>` marca `<html data-wm-tab>` dentro do quadro e o `globals.css` esconde ali o cabeçalho e o convite de instalar (`--wm-header` = 0). Regras puras em `src/lib/portal-tabs.ts` (teste `tests/unit/portal-tabs.test.ts`), componente `src/components/portal-tabs.tsx` no cabeçalho de `src/app/app/layout.tsx`, textos em `src/i18n/modules/portal-tabs.ts`, E2E em `tests/e2e/portal-tabs.spec.ts` (o teste liga as abas no navegador comum com `localStorage["wm.tabs.force"] = "1"`). A abertura animada nunca toca dentro de uma aba.
