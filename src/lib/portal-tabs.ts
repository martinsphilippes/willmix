/**
 * Abas dentro do portal instalado (dono, 10/12/2026; docs/PWA.md, seção 7).
 *
 * Aberto pelo ícone da tela de início, o portal fica numa janela sem a barra
 * do navegador e o Ctrl/⌘ + clique não abre outra aba. Nesse caso o
 * `PortalTabs` (src/components/portal-tabs.tsx) abre o link numa aba do
 * próprio portal, na barra vermelha entre "Portal" e "Visão": cada aba é o
 * portal num quadro (iframe) da mesma origem, sem o cabeçalho, com o menu e a
 * tela dela; trocar de aba não perde o que está aberto em cada uma.
 *
 * Aqui ficam as regras puras (testadas em tests/unit/portal-tabs.test.ts).
 */

/** Guarda as abas da janela (sessionStorage): recarregar a página as mantém. */
export const TAB_STORE_KEY = "wm.tabs";
/** localStorage "1" liga as abas também no navegador comum (testes). */
export const TAB_FORCE_KEY = "wm.tabs.force";
/** Atributo de <html> da página aberta dentro de uma aba. */
export const TAB_ATTR = "data-wm-tab";
/**
 * Modos de janela do aplicativo instalado: a janela própria e a tela cheia
 * (dono, 10/12/2026: em tela cheia a janela do aplicativo deixa de ser
 * "standalone" e o ⌘ + clique ia para o navegador).
 */
export const APP_DISPLAY_MODES = [
  "standalone",
  "fullscreen",
  "window-controls-overlay",
  "minimal-ui",
] as const;

/** Limite de abas abertas além da principal. */
export const MAX_TABS = 8;
/** Tamanho máximo do título de uma aba. */
export const TAB_TITLE_MAX = 28;

export type PortalTab = { id: string; url: string };

/**
 * Marca a página aberta dentro de uma aba antes do primeiro quadro (script no
 * <head>), para o cabeçalho nunca piscar dentro do quadro. Só quando o pai é
 * o próprio portal (outra origem lança erro ao ler o endereço do pai).
 */
export const TAB_BOOT =
  "(function(){try{" +
  "if(window.top!==window.self&&window.parent.location.origin===location.origin)" +
  `document.documentElement.setAttribute(${JSON.stringify(TAB_ATTR)},"")` +
  "}catch(e){}})()";

/** Clique que pede outra aba: Ctrl/⌘ + clique ou o botão do meio. */
export function isTabClick(e: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
}): boolean {
  if (e.button === 1) return true;
  return e.button === 0 && (e.metaKey || e.ctrlKey);
}

/**
 * Endereço que pode abrir numa aba: só telas do portal (`/app…`) da mesma
 * origem. Arquivos, APIs e sites de fora seguem como o navegador faria.
 */
export function tabHref(raw: string, origin: string): string | null {
  let url: URL;
  try {
    url = new URL(raw, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  if (url.pathname !== "/app" && !url.pathname.startsWith("/app/")) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Título da aba: o título da tela (h1) ou, sem ele, o último trecho do endereço. */
export function tabTitle(
  heading: string | null | undefined,
  url: string,
): string {
  const text = (heading ?? "").replace(/\s+/g, " ").trim();
  let title = text;
  if (!title) {
    const path = url.split(/[?#]/)[0].replace(/\/+$/, "");
    const last = path.split("/").filter(Boolean).pop() ?? "";
    title = decodeURIComponent(last).replace(/[-_]+/g, " ");
  }
  if (title.length <= TAB_TITLE_MAX) return title;
  return `${title.slice(0, TAB_TITLE_MAX - 1).trimEnd()}…`;
}

/** Lê as abas guardadas, descartando o que não for válido. */
export function readTabs(raw: string | null): {
  tabs: PortalTab[];
  active: string | null;
} {
  try {
    const data = JSON.parse(raw ?? "") as {
      tabs?: unknown;
      active?: unknown;
    };
    const tabs = (Array.isArray(data.tabs) ? data.tabs : [])
      .filter(
        (t): t is PortalTab =>
          !!t &&
          typeof (t as PortalTab).id === "string" &&
          typeof (t as PortalTab).url === "string" &&
          (t as PortalTab).url.startsWith("/app"),
      )
      .slice(0, MAX_TABS);
    const active =
      typeof data.active === "string" && tabs.some((t) => t.id === data.active)
        ? data.active
        : null;
    return { tabs, active };
  } catch {
    return { tabs: [], active: null };
  }
}

/** Aba que fica à vista quando a aba `closed` fecha: a vizinha, ou a principal. */
export function afterClose(
  tabs: PortalTab[],
  closed: string,
  active: string | null,
): string | null {
  if (active !== closed) return active;
  const i = tabs.findIndex((t) => t.id === closed);
  const rest = tabs.filter((t) => t.id !== closed);
  if (!rest.length) return null;
  return rest[Math.min(i, rest.length - 1)]?.id ?? null;
}
