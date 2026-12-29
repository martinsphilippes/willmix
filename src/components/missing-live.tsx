"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { DRAFT_RESTORE_EVENT } from "./form-values";

/*
 * Campo obrigatório em amarelo ("Preencha este campo") deixa de aparecer
 * pendente assim que recebe valor, sem esperar salvar, e volta ao amarelo se
 * ficar vazio de novo; no aviso "Faltam: …" o item fica riscado. Vale para
 * qualquer linha de campo (FieldRow) marcada como faltando, pelos nomes da
 * âncora (o valor pode estar num campo oculto, como o preço). Linha com regra
 * própria (`data-resolve-self`, ex.: cor com Pantone) decide sozinha; aqui só
 * se desfaz o que foi marcado aqui (`data-resolved-live`).
 *
 * O mesmo para as marcas `field-missing` e `field-missing-frame` (dono,
 * 24/12/2026; src/app/globals.css): com todos os campos do quadro
 * preenchidos, `data-filled` tira o amarelo.
 */

/** Todos os campos da âncora têm valor? Nulo quando algum não está na tela. */
function rowFilled(row: Element): boolean | null {
  const keys = (row.getAttribute("data-field-anchor") ?? "")
    .split(/\s+/)
    .filter(Boolean);
  if (!keys.length) return null;
  const form = row.closest("form");
  for (const key of keys) {
    const el = form
      ? form.elements.namedItem(key)
      : row.querySelector(`[name="${CSS.escape(key)}"]`);
    if (!el) return null;
    const value =
      el instanceof RadioNodeList
        ? el.value
        : el instanceof HTMLInputElement ||
            el instanceof HTMLSelectElement ||
            el instanceof HTMLTextAreaElement
          ? el.value
          : null;
    if (value === null) return null;
    if (!value.trim()) return false;
  }
  return true;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const CONTROLS =
  'input:not([type="hidden"], [type="submit"], [type="button"]), select, textarea';

function controlFilled(el: Control): boolean {
  if (!(el instanceof HTMLInputElement)) return !!el.value.trim();
  if (el.type === "checkbox") return el.checked;
  if (el.type !== "radio") return !!el.value.trim();
  const group = el.form?.elements.namedItem(el.name);
  return group instanceof RadioNodeList ? !!group.value : el.checked;
}

/** O campo (ou todos os do quadro) já tem valor? */
export function boxFilled(box: Element): boolean {
  const list = box.matches(CONTROLS)
    ? [box as Control]
    : [...box.querySelectorAll<Control>(CONTROLS)];
  return list.length > 0 && list.every(controlFilled);
}

export function refreshMissingRows(root: ParentNode = document) {
  for (const box of root.querySelectorAll(
    ".field-missing, .field-missing-frame, [data-filled]",
  ))
    box.toggleAttribute(
      "data-filled",
      box.matches(".field-missing, .field-missing-frame") && boxFilled(box),
    );
  // Linha que deixou de faltar (salvou) não guarda a marca daqui: se faltar
  // de novo, volta ao amarelo.
  for (const row of root.querySelectorAll(
    '[data-resolved-live]:not([data-missing="true"])',
  )) {
    row.removeAttribute("data-resolved");
    row.removeAttribute("data-resolved-live");
  }
  for (const row of root.querySelectorAll(
    '[data-field-row][data-missing="true"]',
  )) {
    if (!row.hasAttribute("data-resolve-self")) {
      const done = rowFilled(row);
      if (done === true && !row.hasAttribute("data-resolved")) {
        row.setAttribute("data-resolved", "");
        row.setAttribute("data-resolved-live", "");
      } else if (done === false && row.hasAttribute("data-resolved-live")) {
        row.removeAttribute("data-resolved");
        row.removeAttribute("data-resolved-live");
      }
    }
    const resolved = row.hasAttribute("data-resolved");
    for (const key of (row.getAttribute("data-field-anchor") ?? "")
      .split(/\s+/)
      .filter(Boolean))
      for (const item of document.querySelectorAll(
        `[data-missing-field="${CSS.escape(key)}"]`,
      ))
        item.toggleAttribute("data-done", resolved);
  }
}

/** Montado uma vez no layout: escuta o que se digita em qualquer formulário. */
export function MissingLive() {
  // Tela nova ou volta de um envio: confere de novo (campo que já abre
  // preenchido, como o CBM calculado pelas medidas).
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    const id = window.setTimeout(() => refreshMissingRows(), 0);
    return () => window.clearTimeout(id);
  }, [pathname, search]);
  useEffect(() => {
    let timer = 0;
    // Depois do React e dos campos que se preenchem sozinhos (CBM, cor).
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => refreshMissingRows(), 0);
    };
    document.addEventListener("input", schedule, true);
    document.addEventListener("change", schedule, true);
    document.addEventListener(DRAFT_RESTORE_EVENT, schedule, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("input", schedule, true);
      document.removeEventListener("change", schedule, true);
      document.removeEventListener(DRAFT_RESTORE_EVENT, schedule, true);
    };
  }, []);
  return null;
}
