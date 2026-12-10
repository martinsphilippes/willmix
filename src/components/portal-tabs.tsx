"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import {
  APP_DISPLAY_MODES,
  MAX_TABS,
  TAB_ATTR,
  TAB_FORCE_KEY,
  TAB_STORE_KEY,
  afterClose,
  isTabClick,
  readTabs,
  tabHref,
  tabTitle,
  type PortalTab,
} from "@/lib/portal-tabs";

/**
 * Abas dentro do portal instalado (dono, 10/12/2026; docs/PWA.md, seção 7).
 *
 * No aplicativo instalado (janela sem a barra do navegador), Ctrl/⌘ + clique
 * ou o botão do meio num link do portal abre a tela numa aba da barra
 * vermelha, entre "Portal" e "Visão", como no navegador: em segundo plano;
 * com Shift junto, já à vista. A aba é o portal num quadro da mesma origem,
 * sem o cabeçalho (`TAB_BOOT` marca o <html> dele), com o menu e a tela
 * dela; o mesmo clique dentro de uma aba abre outra. No navegador comum nada
 * muda (o próprio navegador abre a aba).
 */

type Labels = {
  bar: string;
  main: string;
  close: string;
  limit: string;
};

type Meta = { title: string; url: string };

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem(TAB_FORCE_KEY) === "1") return true;
  } catch {
    // sem localStorage: segue pela janela
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    APP_DISPLAY_MODES.some((m) => matchMedia(`(display-mode: ${m})`).matches)
  );
}

function headingOf(doc: Document | null | undefined): string | null {
  const h = doc?.querySelector("main h1");
  return h?.textContent ?? null;
}

let seq = 0;
const newId = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`;

export function PortalTabs({ labels }: { labels: Labels }) {
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [tabs, setTabs] = useState<PortalTab[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [meta, setMeta] = useState<Record<string, Meta>>({});
  const [mainTitle, setMainTitle] = useState("");
  const [full, setFull] = useState(false);
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const loaded = useRef(false);
  // Só grava depois de ler o que estava guardado (senão a lista vazia apaga).
  const [ready, setReady] = useState(false);

  // Liga só no aplicativo instalado (também em tela cheia) e nunca dentro de uma aba.
  useEffect(() => {
    if (document.documentElement.hasAttribute(TAB_ATTR)) return;
    // Entrar e sair da tela cheia troca o modo da janela: as abas seguem.
    const medias = APP_DISPLAY_MODES.map((m) =>
      matchMedia(`(display-mode: ${m})`),
    );
    const update = () => setEnabled(isStandalone());
    update();
    medias.forEach((m) => m.addEventListener("change", update));
    return () => medias.forEach((m) => m.removeEventListener("change", update));
  }, []);

  // As abas da janela sobrevivem ao recarregar.
  useEffect(() => {
    if (!enabled || loaded.current) return;
    loaded.current = true;
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(TAB_STORE_KEY);
    } catch {
      raw = null;
    }
    const saved = readTabs(raw);
    setTabs(saved.tabs);
    setActive(saved.active);
    setReady(true);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !ready) return;
    const urls = tabs.map((t) => ({ id: t.id, url: meta[t.id]?.url ?? t.url }));
    try {
      sessionStorage.setItem(
        TAB_STORE_KEY,
        JSON.stringify({ tabs: urls, active }),
      );
    } catch {
      // sem sessionStorage: as abas valem até recarregar
    }
  }, [enabled, ready, tabs, active, meta]);

  // A tela principal mudou (menu dela, sino, logo): ela volta à vista.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- segue a navegação da janela principal
    setActive(null);
  }, [pathname]);

  const count = useRef(0);
  useEffect(() => {
    count.current = tabs.length;
  }, [tabs]);
  const open = useCallback((href: string, focus: boolean) => {
    if (count.current >= MAX_TABS) {
      setFull(true);
      window.setTimeout(() => setFull(false), 2500);
      return;
    }
    count.current += 1;
    const tab = { id: newId(), url: href };
    setTabs((list) => [...list, tab]);
    if (focus) setActive(tab.id);
  }, []);

  // Ctrl/⌘ + clique (ou botão do meio) num link do portal, na janela
  // principal ou dentro de uma aba.
  const onLinkClick = useCallback(
    (e: MouseEvent) => {
      if (e.defaultPrevented || !isTabClick(e)) return;
      const target = e.target as Element | null;
      const a = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download")) return;
      const href = tabHref(a.href, window.location.origin);
      if (!href) return;
      e.preventDefault();
      open(href, e.shiftKey);
    },
    [open],
  );

  useEffect(() => {
    if (!enabled) return;
    document.addEventListener("click", onLinkClick, true);
    document.addEventListener("auxclick", onLinkClick, true);
    return () => {
      document.removeEventListener("click", onLinkClick, true);
      document.removeEventListener("auxclick", onLinkClick, true);
    };
  }, [enabled, onLinkClick]);

  // O quadro carregou (ou recarregou): o clique dentro dele também abre aba.
  const onFrameLoad = useCallback(
    (frame: HTMLIFrameElement) => {
      const doc = frame.contentDocument;
      if (!doc) return;
      doc.addEventListener("click", onLinkClick, true);
      doc.addEventListener("auxclick", onLinkClick, true);
    },
    [onLinkClick],
  );

  // Título e endereço de cada aba (a tela muda dentro do quadro sem avisar).
  useEffect(() => {
    if (!enabled) return;
    const read = () => {
      setMainTitle((old) => {
        const next = tabTitle(headingOf(document), window.location.pathname);
        return old === next ? old : next;
      });
      if (!tabs.length) return;
      setMeta((old) => {
        let changed = false;
        const next: Record<string, Meta> = {};
        for (const t of tabs) {
          const frame = frames.current.get(t.id);
          let url = old[t.id]?.url ?? t.url;
          let heading: string | null = null;
          try {
            const loc = frame?.contentWindow?.location;
            // Antes de carregar o quadro está em about:blank: fica o endereço pedido.
            const here = loc ? tabHref(loc.href, window.location.origin) : null;
            if (here) url = here;
            heading = headingOf(frame?.contentDocument);
          } catch {
            // quadro saiu da origem (não deveria): mantém o que tinha
          }
          const title = tabTitle(heading, url);
          next[t.id] = { title, url };
          if (old[t.id]?.title !== title || old[t.id]?.url !== url)
            changed = true;
        }
        if (Object.keys(old).length !== tabs.length) changed = true;
        return changed ? next : old;
      });
    };
    read();
    const timer = window.setInterval(read, 1000);
    return () => window.clearInterval(timer);
  }, [enabled, tabs, pathname]);

  const close = (id: string) => {
    setActive((current) => afterClose(tabs, id, current));
    setTabs((list) => list.filter((t) => t.id !== id));
    frames.current.delete(id);
  };

  if (!enabled || !tabs.length) return null;

  const chip = (selected: boolean) =>
    `group flex h-8 w-44 min-w-20 shrink items-center rounded-md text-xs font-medium transition-colors ${
      selected
        ? "bg-white text-brand-800 shadow-sm"
        : "bg-white/10 text-white/90 hover:bg-white/20"
    }`;

  return (
    <>
      <div
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
        role="tablist"
        aria-label={labels.bar}
        data-portal-tabs
        data-no-translate
      >
        <div className={chip(active === null)}>
          <button
            type="button"
            role="tab"
            aria-selected={active === null}
            className="h-full min-w-0 flex-1 truncate rounded-md px-2.5 text-left"
            onClick={() => setActive(null)}
            title={mainTitle || labels.main}
            data-portal-tab="main"
          >
            {mainTitle || labels.main}
          </button>
        </div>
        {tabs.map((t) => {
          const title = meta[t.id]?.title ?? tabTitle(null, t.url);
          const selected = active === t.id;
          return (
            <div
              key={t.id}
              className={chip(selected)}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  close(t.id);
                }
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={selected}
                className="h-full min-w-0 flex-1 truncate rounded-l-md pl-2.5 pr-1 text-left"
                onClick={() => setActive(t.id)}
                title={title}
                data-portal-tab={t.id}
              >
                {title}
              </button>
              <button
                type="button"
                aria-label={`${labels.close}: ${title}`}
                title={labels.close}
                className={`mr-1 grid h-6 w-6 shrink-0 place-items-center rounded ${
                  selected ? "hover:bg-brand-50" : "hover:bg-white/20"
                }`}
                onClick={() => close(t.id)}
                data-portal-tab-close
              >
                <svg
                  viewBox="0 0 16 16"
                  className="h-3 w-3"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>
          );
        })}
        {full ? (
          <span className="shrink-0 px-2 text-xs text-white/85" role="status">
            {labels.limit}
          </span>
        ) : null}
      </div>
      {createPortal(
        <div
          className="fixed inset-x-0 bottom-0 top-(--wm-header) z-30 bg-[#f5f5f6] print:hidden"
          hidden={active === null}
          data-portal-tab-frames
        >
          {tabs.map((t) => (
            <iframe
              key={t.id}
              ref={(el) => {
                if (el) frames.current.set(t.id, el);
              }}
              src={t.url}
              title={meta[t.id]?.title ?? tabTitle(null, t.url)}
              className="absolute inset-0 h-full w-full border-0"
              hidden={active !== t.id}
              onLoad={(e) => onFrameLoad(e.currentTarget)}
              data-portal-tab-frame={t.id}
            />
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
