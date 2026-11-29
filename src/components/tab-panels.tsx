"use client";

import { useEffect, useState } from "react";
import { cx } from "@/components/ui";

/*
 * Abas de uma página (dono, 29/11/2026, ficha do produto): os temas ficam
 * em painéis (`[data-tab-panel="<aba>"]`), todos na página, e a barra mostra
 * um por vez. Trocar de aba não recarrega nem perde o que foi digitado. A
 * aba aberta é lembrada por página (na aba do navegador), e um link com
 * âncora (#fotos, ou o id de algo dentro de um painel) abre a aba certa.
 */
export interface TabItem {
  id: string;
  label: string;
}

export function TabBar({
  tabs,
  storageKey,
  initial,
  ariaLabel,
}: {
  tabs: readonly TabItem[];
  storageKey: string;
  /** Aba de partida (a primeira, quando não vem). */
  initial?: string;
  ariaLabel: string;
}) {
  const first = initial ?? tabs[0]?.id ?? "";
  const [active, setActive] = useState(first);

  // Na chegada: a aba da âncora, senão a lembrada.
  useEffect(() => {
    const ids = new Set(tabs.map((t) => t.id));
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      if (!id) return null;
      if (ids.has(id)) return id;
      const panel = document
        .getElementById(id)
        ?.closest<HTMLElement>("[data-tab-panel]");
      return panel?.dataset.tabPanel ?? null;
    };
    let remembered: string | null = null;
    try {
      remembered = sessionStorage.getItem(`tab:${storageKey}`);
    } catch {
      // Sem armazenamento (aba privada): só não lembra.
    }
    const start =
      fromHash() ?? (remembered && ids.has(remembered) ? remembered : null);
    // No próximo quadro: a troca não entra no meio da montagem.
    const frame = start ? requestAnimationFrame(() => setActive(start)) : 0;
    const onHash = () => {
      const id = fromHash();
      if (id) setActive(id);
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onHash);
    };
  }, [tabs, storageKey]);

  // Mostra só o painel da aba aberta.
  useEffect(() => {
    document
      .querySelectorAll<HTMLElement>("[data-tab-panel]")
      .forEach((panel) => {
        panel.hidden = panel.dataset.tabPanel !== active;
      });
    try {
      sessionStorage.setItem(`tab:${storageKey}`, active);
    } catch {
      // Sem armazenamento: segue sem lembrar.
    }
  }, [active, storageKey]);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="sticky top-0 z-20 -mx-1 mt-3 flex gap-1 overflow-x-auto border-b border-zinc-200 bg-zinc-50/95 px-1 backdrop-blur"
      data-tab-bar
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          onClick={() => setActive(tab.id)}
          className={cx(
            "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
            active === tab.id
              ? "border-brand-600 text-brand-700"
              : "border-transparent text-zinc-600 hover:text-zinc-900",
          )}
          data-tab={tab.id}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
