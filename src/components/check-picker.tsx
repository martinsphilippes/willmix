"use client";

import { useMemo, useState } from "react";
import { textMatches } from "@/lib/party-families";
import { cx } from "./ui";

export interface CheckOption {
  value: string;
  name: string;
  /** Embaixo do nome, para reconhecer e buscar. */
  detail: string;
}

export interface CheckPickerLabels {
  search: string;
  /** "Selecionadas ({n})". */
  selected: string;
  none: string;
  noMatch: string;
  /** "Tirar {name}". */
  remove: string;
}

/*
 * Várias escolhas de uma lista, com busca e as selecionadas à vista
 * (docs/PARTNER_FAMILIES.md): as Famílias do parceiro e os Suppliers da
 * Família. As caixas escondidas pela busca continuam no formulário: gravar
 * não perde a seleção.
 */
export function CheckPicker({
  name,
  marker,
  options,
  selected,
  labels,
  properNames = false,
}: {
  /** Nome do campo no formulário (um valor por caixa marcada). */
  name: string;
  /** Seletores `data-<list>-…` (o conjunto) e `data-<item>-…` (cada opção). */
  marker: { list: string; item: string };
  options: CheckOption[];
  selected: string[];
  labels: CheckPickerLabels;
  /** Nomes de empresa: não são traduzidos na tela. */
  properNames?: boolean;
}) {
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(selected));
  const [query, setQuery] = useState("");
  const shown = useMemo(
    () =>
      new Set(
        options
          .filter((o) => textMatches(`${o.name} ${o.detail}`, query))
          .map((o) => o.value),
      ),
    [options, query],
  );
  const toggle = (value: string, on: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (on) next.add(value);
      else next.delete(value);
      return next;
    });
  const picked = options.filter((o) => chosen.has(o.value));
  const { list, item } = marker;
  const noTranslate = properNames ? { "data-no-translate": "" } : {};
  return (
    <div className="space-y-3" {...{ [`data-${list}-picker`]: "" }}>
      <div {...{ [`data-${list}-selected`]: picked.length }}>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {labels.selected.replace("{n}", String(picked.length))}
        </p>
        {picked.length ? (
          <ul className="flex flex-wrap gap-1.5" {...noTranslate}>
            {picked.map((o) => (
              <li
                key={o.value}
                className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-brand-900 ring-1 ring-inset ring-brand-200"
                {...{ [`data-${item}-chip`]: o.value }}
              >
                {o.name}
                <button
                  type="button"
                  onClick={() => toggle(o.value, false)}
                  className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-brand-700 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-brand-600"
                  aria-label={labels.remove.replace("{name}", o.name)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500">{labels.none}</p>
        )}
      </div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        // Enter na busca não grava o formulário.
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
        }}
        placeholder={labels.search}
        aria-label={labels.search}
        className="w-full max-w-md rounded-lg border border-zinc-300 px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-brand-600"
        {...{ [`data-${list}-search`]: "" }}
      />
      <div
        className={cx(
          "grid gap-1 sm:grid-cols-2 lg:grid-cols-3",
          options.length > 30 && "max-h-80 overflow-y-auto",
        )}
        {...noTranslate}
      >
        {options.map((o) => (
          <label
            key={o.value}
            hidden={!shown.has(o.value)}
            className="flex min-w-0 items-center gap-2 rounded-md px-1 py-0.5 text-sm hover:bg-zinc-50"
            {...{ [`data-${item}-option`]: o.value }}
          >
            <input
              type="checkbox"
              name={name}
              value={o.value}
              checked={chosen.has(o.value)}
              onChange={(e) => toggle(o.value, e.target.checked)}
              className="h-4 w-4 shrink-0 accent-brand-600"
              {...{ [`data-${item}`]: o.value }}
            />
            <span className="min-w-0">
              {o.name}
              <span
                className="block truncate text-[11px] text-zinc-500"
                title={o.detail}
              >
                {o.detail}
              </span>
            </span>
          </label>
        ))}
      </div>
      {shown.size === 0 ? (
        <p
          className="text-sm text-zinc-500"
          {...{ [`data-${list}-no-match`]: "" }}
        >
          {labels.noMatch}
        </p>
      ) : null}
    </div>
  );
}
