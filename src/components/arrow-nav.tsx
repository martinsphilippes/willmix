"use client";

import { useEffect } from "react";
import {
  arrowLeavesField,
  caretOnArrival,
  isArrowKey,
  isNavigableType,
  pickArrowTarget,
  type ArrowKey,
} from "@/lib/arrow-nav";

/*
 * Setas entre os campos de todo formulário do portal (dono, 08/12/2026;
 * regras em `src/lib/arrow-nav.ts`). Um só ouvinte no layout raiz: vale para
 * as telas que existem e as que vão nascer, sem nada em cada campo. O ouvinte
 * fica no fim do caminho do evento e respeita quem já tratou a seta antes
 * (`preventDefault`: listas com busca, a tabela do book), as teclas com
 * Shift, Ctrl, Alt ou ⌘ e a digitação por composição (chinês).
 *
 * Os campos vizinhos são os do mesmo formulário (`<form>`), da mesma janela
 * (`dialog`) ou do grupo marcado com `data-arrow-scope`; fora deles, os da
 * página. Fica de fora quem estiver dentro de `[data-no-arrow-nav]` (exceção
 * com o motivo, conferida por `tests/unit/arrow-nav-rule.test.ts`).
 */

const FIELDS = "input, select, textarea";
const SCOPE = "form, dialog, [role=dialog], [data-arrow-scope]";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isField(el: Element | null): el is Field {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  );
}

/** Campo que pode receber o foco pela seta (à vista, ativo, no Tab). */
function reachable(el: Field): boolean {
  if (el.disabled || el.tabIndex < 0) return false;
  if (el instanceof HTMLInputElement && !isNavigableType(el.type)) return false;
  if (el.closest("[inert], [aria-hidden=true], [data-no-arrow-nav]"))
    return false;
  if (!el.getClientRects().length) return false;
  const style = getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none";
}

function selection(el: Field): [number | null, number | null] {
  if (el instanceof HTMLSelectElement) return [null, null];
  try {
    return [el.selectionStart, el.selectionEnd];
  } catch {
    return [null, null];
  }
}

function placeCaret(el: Field, key: ArrowKey) {
  if (el instanceof HTMLSelectElement) return;
  if (el instanceof HTMLInputElement && el.type === "checkbox") return;
  try {
    const at = caretOnArrival(key) === "start" ? 0 : el.value.length;
    el.setSelectionRange(at, at);
  } catch {
    // Campo sem cursor (e-mail, número): fica como o navegador deixar.
  }
}

export function ArrowNav() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      if (!isArrowKey(event.key)) return;
      const from = event.target;
      if (!(from instanceof Element) || !isField(from)) return;
      if (from.closest("[data-no-arrow-nav]")) return;
      const [start, end] = selection(from);
      const leaves = arrowLeavesField(event.key, {
        tag: from.tagName.toLowerCase(),
        type: from instanceof HTMLInputElement ? from.type : "",
        listField:
          from.getAttribute("role") === "combobox" ||
          (from instanceof HTMLInputElement && !!from.getAttribute("list")),
        listOpen: from.getAttribute("aria-expanded") === "true",
        value: from instanceof HTMLSelectElement ? "" : from.value,
        selectionStart: start,
        selectionEnd: end,
      });
      if (!leaves) return;
      const scope = from.closest(SCOPE) ?? document.body;
      const fields = Array.from(scope.querySelectorAll(FIELDS)).filter(
        (el): el is Field => isField(el) && (el === from || reachable(el)),
      );
      // Formulário aninhado na página (outra tela dentro dela): só os dele.
      const own =
        scope === document.body
          ? fields.filter((el) => !el.closest(SCOPE) || el === from)
          : fields;
      const index = own.indexOf(from);
      if (index < 0 || own.length < 2) return;
      const boxes = own.map((el) => el.getBoundingClientRect());
      const target = pickArrowTarget(event.key, index, boxes);
      if (target === null) return;
      const to = own[target];
      event.preventDefault();
      to.focus();
      placeCaret(to, event.key);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return null;
}
