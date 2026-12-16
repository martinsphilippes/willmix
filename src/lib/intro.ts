/**
 * Abertura do portal (vídeo, só no desktop). A decisão de tocar é tomada por
 * um script inline no `<head>` (INTRO_BOOT), antes do primeiro quadro: assim a
 * tela já nasce coberta e a página nunca pisca antes da animação. Quem toca o
 * vídeo (`public/intro/wellmix-intro.*`) é `src/components/intro-player.tsx`.
 *
 * Regras (documentadas em docs/ARQUITETURA.md, seção 6):
 * - só com janela de 1024 px ou mais (breakpoint `lg`): o celular nunca vê;
 * - toca na primeira abertura do dia (localStorage, data local do navegador)
 *   e ao recarregar (F5) a página inicial (`/app` ou `/login`); navegar pelo
 *   menu ou abrir outra aba no mesmo dia não repete;
 * - "Pular", Esc, Enter ou espaço encerram na hora;
 * - nunca em navegador automatizado (`navigator.webdriver`: Playwright,
 *   Lighthouse), para o E2E e as auditorias não esperarem a animação;
 * - nunca para quem pede menos movimento (`prefers-reduced-motion`);
 * - `?intro=always` força (ignora as regras acima e não marca o dia) e
 *   `?intro=off` não toca.
 *
 * Em `<html>`, `data-wm-intro` conta a fase: `pending` (coberta, vídeo a
 * caminho) → `playing` → `done` (a página "pousa", transição em globals.css)
 * → atributo removido.
 */

/** Dia (local) em que a abertura já tocou neste navegador (localStorage). */
export const INTRO_DAY_KEY = "wellmix-intro-day";
/** Páginas iniciais: recarregar (F5) uma delas toca de novo. */
export const INTRO_HOME_PATHS = ["/app", "/login"] as const;
/** Janela mínima: o mesmo `lg` do Tailwind, onde o login vira duas colunas. */
export const INTRO_MEDIA = "(min-width: 1024px)";
/** Quem pede menos movimento não vê a abertura. */
export const INTRO_REDUCED_MEDIA = "(prefers-reduced-motion: reduce)";
/**
 * O vídeo, em dois formatos (1920 × 1080, 60 quadros, sem som, ~7,7 s; o
 * novo do dono "Go Wellmix Go!" desde 16/12/2026, com nome novo para o navegador não tocar o
 * antigo guardado): o MP4
 * (H.264) para Chrome, Safari, Edge e Firefox, e o WebM (VP9) para o Chromium
 * sem H.264 (Playwright). O navegador escolhe o primeiro que sabe tocar.
 */
export const INTRO_VIDEO = {
  mp4: {
    src: "/intro/wellmix-intro-v3.mp4",
    type: 'video/mp4; codecs="avc1.640032"',
  },
  webm: {
    src: "/intro/wellmix-intro-v3.webm",
    type: 'video/webm; codecs="vp9"',
  },
  /** Primeiro quadro, para a tela não ficar vazia enquanto o vídeo carrega. */
  poster: "/intro/wellmix-intro-v3-poster.jpg",
} as const;
/** Atributo de fase em `<html>`. */
export const INTRO_ATTR = "data-wm-intro";

/**
 * Script inline do `<head>`: sem dependências, tolerante a navegador sem
 * storage ou sem Performance API (qualquer erro = não toca, a página aparece
 * normalmente). Marca o dia só quando decide tocar.
 */
export const INTRO_BOOT =
  "(function(){try{" +
  // Dentro de uma aba do portal instalado (quadro), nunca.
  'if(typeof window!=="undefined"&&window.top!==window.self)return;' +
  'var q=new URLSearchParams(location.search).get("intro");' +
  'if(q==="off")return;' +
  'if(q!=="always"){' +
  "if(navigator.webdriver)return;" +
  `if(!matchMedia(${JSON.stringify(INTRO_MEDIA)}).matches)return;` +
  `if(matchMedia(${JSON.stringify(INTRO_REDUCED_MEDIA)}).matches)return;` +
  'var d=new Date(),today=d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();' +
  `if(localStorage.getItem(${JSON.stringify(INTRO_DAY_KEY)})===today){` +
  "var again=false;" +
  'try{var nav=performance.getEntriesByType("navigation")[0];' +
  `again=!!nav&&nav.type==="reload"&&${JSON.stringify([...INTRO_HOME_PATHS])}.indexOf(location.pathname)>-1}catch(e){}` +
  "if(!again)return}" +
  `localStorage.setItem(${JSON.stringify(INTRO_DAY_KEY)},today)}` +
  `document.documentElement.setAttribute(${JSON.stringify(INTRO_ATTR)},"pending")` +
  "}catch(e){}})();";
