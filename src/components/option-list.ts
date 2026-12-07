"use client";

import { useLayoutEffect, type RefObject } from "react";

/*
 * Regras comuns das listas com busca do portal (dono, 05/12/2026): a lista
 * visível vem em ordem alfabética e, ao andar com as setas, a opção em foco
 * nunca some da vista (a lista rola junto). Usado pelo SearchSelect, pelo
 * SearchPicker, pelo FilterCombobox e pelo SaveCombobox.
 */

const collators = new Map<string, Intl.Collator>();
function collator(locale?: string) {
  const key = locale ?? "pt-BR";
  let c = collators.get(key);
  if (!c) {
    c = new Intl.Collator(key, { numeric: true, sensitivity: "base" });
    collators.set(key, c);
  }
  return c;
}

/**
 * Ordem alfabética pelo texto mostrado, sem acento nem caixa e com os números
 * na ordem natural ("Item 2" antes de "Item 10"). As opções sem valor
 * (`isBlank`: "Todos", "—", "Selecione") ficam no alto, como estavam; com
 * grupos (`groupOf`), cada grupo fica onde estava e a ordem vale dentro dele.
 */
export function sortOptionsByLabel<T>(
  options: readonly T[],
  labelOf: (option: T) => string,
  {
    groupOf,
    isBlank,
    locale,
  }: {
    groupOf?: (option: T) => string | null | undefined;
    isBlank?: (option: T) => boolean;
    locale?: string;
  } = {},
): T[] {
  const c = collator(locale);
  const groups: string[] = [];
  const byGroup = new Map<string, T[]>();
  const blanks: T[] = [];
  for (const option of options) {
    if (isBlank?.(option)) {
      blanks.push(option);
      continue;
    }
    const g = groupOf?.(option) ?? "";
    let list = byGroup.get(g);
    if (!list) {
      list = [];
      byGroup.set(g, list);
      groups.push(g);
    }
    list.push(option);
  }
  const sorted = groups.flatMap((g) =>
    [...(byGroup.get(g) ?? [])].sort((a, b) =>
      c.compare(labelOf(a).trim(), labelOf(b).trim()),
    ),
  );
  return [...blanks, ...sorted];
}

/**
 * Rola a lista só o necessário para a opção em foco (`[data-active]` ou
 * `aria-selected`, pelo `selector`) ficar à vista; sem mexer na página.
 */
export function scrollOptionIntoView(
  list: HTMLElement | null,
  selector = "[data-option-active]",
) {
  const item = list?.querySelector<HTMLElement>(selector);
  if (!list || !item) return;
  const top = item.offsetTop;
  const bottom = top + item.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight)
    list.scrollTop = bottom - list.clientHeight;
}

/** A cada troca da opção em foco (ou ao abrir), a lista acompanha. */
export function useActiveOptionInView(
  list: RefObject<HTMLElement | null>,
  active: number,
  open: boolean,
) {
  useLayoutEffect(() => {
    if (open) scrollOptionIntoView(list.current);
  }, [list, active, open]);
}

/**
 * O que a pessoa pôs num campo que mostrava `label`: o texto novo sem a
 * escolha que já estava lá (no começo ou no fim; em outro lugar, tudo).
 */
export function typedOver(text: string, label: string) {
  if (!label) return text;
  if (text.startsWith(label)) return text.slice(label.length);
  if (text.endsWith(label)) return text.slice(0, -label.length);
  return text;
}
