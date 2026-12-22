"use client";

import { useEffect, useRef } from "react";

/*
 * O que a caixa (`DialogBox`) e o painel lateral (`SidePanel`) têm em comum
 * (padrão P11): a página de baixo não rola enquanto um deles está aberto, e o
 * Esc fecha só o de cima.
 */

let locks = 0;
let before = "";

/** A página de baixo parada; com mais de um aberto, volta no último. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    if (locks++ === 0) {
      before = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    return () => {
      if (--locks === 0) document.body.style.overflow = before;
    };
  }, [active]);
}

const stack: symbol[] = [];

/** Esc fecha o painel de cima, se nenhuma lista ou caixa já usou a tecla. */
export function useEscape(onEscape: () => void) {
  const latest = useRef(onEscape);
  useEffect(() => {
    latest.current = onEscape;
  });
  useEffect(() => {
    const id = Symbol("overlay");
    stack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (stack.at(-1) !== id) return;
      // Uma caixa aberta por cima do painel fecha sozinha (é do navegador).
      if (document.querySelector("dialog[open]")) return;
      latest.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
    };
  }, []);
}
