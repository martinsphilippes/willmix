"use client";

import { useEffect, useRef, useState } from "react";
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
  // Âncora já levada até a tela: a página que se atualiza (salvar, recarga
  // dos dados) não rola de novo para ela.
  const revealed = useRef<string | null>(null);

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
    // Âncora de algo dentro de um painel (#fiscal, #demo): o navegador não
    // rola até o que está escondido; com a aba aberta, leva até lá.
    let alive = true;
    const reveal = (tries = 0) => {
      if (!alive) return;
      const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      const target = id && !ids.has(id) ? document.getElementById(id) : null;
      const panel = target?.closest<HTMLElement>("[data-tab-panel]");
      if (!target || !panel) return;
      if (panel.hidden) {
        if (tries < 10) requestAnimationFrame(() => reveal(tries + 1));
        return;
      }
      target.scrollIntoView({ block: "start" });
    };
    const anchored = fromHash();
    const start =
      anchored ?? (remembered && ids.has(remembered) ? remembered : null);
    // No próximo quadro: a troca não entra no meio da montagem.
    const frame = start
      ? requestAnimationFrame(() => {
          setActive(start);
          if (anchored && revealed.current !== window.location.hash) {
            revealed.current = window.location.hash;
            reveal();
          }
        })
      : 0;
    const onHash = () => {
      const id = fromHash();
      if (!id) return;
      setActive(id);
      revealed.current = window.location.hash;
      reveal();
    };
    window.addEventListener("hashchange", onHash);
    // Link interno do Next (`<Link href="#x">`) troca o endereço sem o
    // evento hashchange: depois do clique, confere a âncora de novo.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#']");
      if (!a) return;
      const before = window.location.href;
      // O Next troca o endereço numa transição: espera a troca (até ~1 s).
      let tries = 0;
      const check = () => {
        if (window.location.href !== before || tries > 20) {
          if (window.location.hash) onHash();
          return;
        }
        tries += 1;
        setTimeout(check, 50);
      };
      setTimeout(check, 0);
    };
    document.addEventListener("click", onClick);
    return () => {
      alive = false;
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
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

/**
 * Formulário com campos em mais de uma aba (dono, 02/12/2026,
 * Configurações): o navegador não mostra o aviso de um campo inválido que
 * está numa aba escondida, e o envio parava sem dizer nada. Quando nenhum
 * dos campos inválidos está à vista, abre a aba do primeiro e refaz a
 * conferência, agora com o campo na tela.
 */
export function TabInvalidOpener({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const hiddenPanel = (field: HTMLElement) => {
      const panel = field.closest<HTMLElement>("[data-tab-panel]");
      return panel?.hidden ? panel : null;
    };
    // Os campos inválidos de uma conferência avisam em sequência.
    let pass: HTMLElement[] | null = null;
    const onInvalid = (event: Event) => {
      if (!(event.target instanceof HTMLElement)) return;
      if (!pass) {
        const fields: HTMLElement[] = [];
        pass = fields;
        window.setTimeout(() => {
          pass = null;
          // Com um campo inválido à vista, o navegador já mostrou o aviso.
          if (fields.some((field) => !hiddenPanel(field))) return;
          const panel = hiddenPanel(fields[0]);
          const tab = panel
            ? document.querySelector<HTMLElement>(
                `[data-tab-bar] [data-tab="${panel.dataset.tabPanel}"]`,
              )
            : null;
          if (!panel || !tab) return;
          tab.click();
          const report = (tries: number) => {
            if (!panel.hidden) form.reportValidity();
            else if (tries < 10) requestAnimationFrame(() => report(tries + 1));
          };
          requestAnimationFrame(() => report(0));
        }, 0);
      }
      pass.push(event.target);
    };
    // O aviso de campo inválido não sobe (não borbulha): escuta na descida.
    form.addEventListener("invalid", onInvalid, true);
    return () => form.removeEventListener("invalid", onInvalid, true);
  }, [formId]);
  return null;
}
