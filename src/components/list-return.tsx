"use client";

import { useEffect } from "react";
import {
  isFresh,
  parseTableView,
  readListReturn,
  writeListReturn,
  type ReturnList,
} from "@/lib/list-return";

/*
 * Volta para a lista como ela estava (dono, 19/11/2026; src/lib/list-return.ts):
 * `ListReturnMemory`, na lista: ao abrir uma linha (links com
 * `data-list-return`), guarda o endereço, a vista da tabela e a rolagem; ao
 * voltar para o mesmo endereço (pelo "Voltar" do portal, o único da tela;
 * P4, dono, 21/12/2026), devolve a rolagem (a TableTools devolve a busca, a
 * ordem e a página dela).
 */

/** O que a pessoa faz que interrompe a volta da rolagem (ela já está rolando). */
const USER_INPUT = ["wheel", "touchstart", "keydown", "mousedown"] as const;

export function ListReturnMemory({ list }: { list: ReturnList }) {
  useEffect(() => {
    const here = window.location.pathname + window.location.search;
    const saved = readListReturn(list);
    let frame = 0;
    let stopped = false;
    const onInput = () => stop();
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const type of USER_INPUT)
        window.removeEventListener(type, onInput, true);
    };
    if (saved && saved.url === here && isFresh(saved, Date.now())) {
      for (const type of USER_INPUT)
        window.addEventListener(type, onInput, {
          capture: true,
          passive: true,
        });
      /* A tabela ainda vai para a página guardada e a navegação pode rolar ao
         topo depois desta tela montar: insiste por alguns quadros, até a
         rolagem ficar no lugar. */
      let tries = 0;
      const step = () => {
        if (stopped) return;
        tries += 1;
        if (Math.abs(window.scrollY - saved.y) > 1)
          window.scrollTo({ top: saved.y, left: 0, behavior: "instant" });
        const placed = Math.abs(window.scrollY - saved.y) <= 1;
        if ((placed && tries >= 12) || tries >= 90) {
          stop();
          writeListReturn(list, null);
          return;
        }
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    } else if (saved) {
      // Outra vista da lista (outro filtro, outra página): o guardado não vale.
      writeListReturn(list, null);
    }
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.(
        "a[data-list-return]",
      );
      if (!link) return;
      const raw = document.querySelector<HTMLElement>(
        `[data-table-return="${list}"]`,
      )?.dataset.tableState;
      let table = null;
      try {
        table = raw ? parseTableView(JSON.parse(raw)) : null;
      } catch {
        table = null;
      }
      writeListReturn(list, {
        url: window.location.pathname + window.location.search,
        y: Math.round(window.scrollY),
        at: Date.now(),
        table,
      });
    };
    document.addEventListener("click", onClick, true);
    return () => {
      stop();
      document.removeEventListener("click", onClick, true);
    };
  }, [list]);
  return null;
}
