"use client";

import { useEffect } from "react";

/**
 * Âncora dentro de um quadro recolhido (o restante do pedido, a Venda ao
 * cliente, o Pagamento do cliente): o link de outra tela (#production,
 * #receiving, #customer-payment...) ou de um marco abre os quadros em volta
 * e rola até ela, ao abrir a página e a cada troca do "#".
 */
export function RevealHashTarget() {
  useEffect(() => {
    const reveal = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const target = window.document.getElementById(id);
      if (!target) return;
      let opened = false;
      for (
        let el: HTMLElement | null = target;
        el;
        el = el.parentElement
      ) {
        if (el instanceof HTMLDetailsElement && !el.open) {
          el.open = true;
          opened = true;
        }
      }
      if (opened) {
        window.requestAnimationFrame(() =>
          target.scrollIntoView({ block: "start" }),
        );
      }
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  return null;
}
