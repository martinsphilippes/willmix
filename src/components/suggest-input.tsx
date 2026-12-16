"use client";

import type { ComponentProps } from "react";
import { useId, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui";
import { sortOptionsByLabel, useActiveOptionInView } from "./option-list";

/*
 * Texto livre com sugestões (dono, 04/12/2026: "se for lista, tem que
 * listar; se não for, tem que parecer só texto"). O <datalist> do navegador
 * mostra a seta de lista e, com o campo preenchido, não lista nada. Aqui:
 * ao tocar no campo, a lista mostra todas as sugestões (filtradas pelo que
 * se digita, sem acento) e o valor pode ser qualquer texto. Sem sugestões
 * além do próprio valor, o campo é só texto, sem lista nenhuma.
 */

const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

export function SuggestInput({
  options,
  defaultValue = "",
  className,
  ...props
}: Omit<ComponentProps<"input">, "defaultValue" | "list"> & {
  options: readonly string[];
  defaultValue?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  // Abriu e ainda não digitou: mostra todas (o valor atual não filtra).
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = useMemo(() => {
    const q = fold(value);
    // Ordem alfabética da lista visível (dono, 05/12/2026).
    return sortOptionsByLabel(
      options.filter((o) => !typed || !q || fold(o).includes(q)),
      (o) => o,
    );
  }, [options, value, typed]);
  const list = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useActiveOptionInView(list, active, open);
  // Nada além do próprio valor para sugerir: só texto.
  const hasList = options.some((o) => fold(o) !== fold(defaultValue));
  if (!hasList)
    return (
      <Input
        {...props}
        className={className}
        defaultValue={defaultValue}
        autoComplete="off"
      />
    );
  const choose = (option: string) => {
    setValue(option);
    setOpen(false);
    setActive(-1);
    // Avisa o formulário, como a lista do navegador fazia (a busca ao
    // digitar e os rascunhos escutam o "input").
    requestAnimationFrame(() =>
      field.current?.dispatchEvent(new Event("input", { bubbles: true })),
    );
  };
  const visible = open && shown.length > 0;
  return (
    <div className="relative">
      <Input
        {...props}
        ref={field}
        className={className}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        onFocus={(e) => {
          setOpen(true);
          setTyped(false);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          // O clique na opção chega depois do blur.
          closeTimer.current = setTimeout(() => setOpen(false), 120);
          props.onBlur?.(e);
        }}
        onChange={(e) => {
          setValue(e.target.value);
          setTyped(true);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, shown.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter" && visible && active >= 0) {
            e.preventDefault();
            choose(shown[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {visible ? (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-zinc-200 bg-white py-1 text-sm shadow-lg"
          data-suggest-list
        >
          {shown.map((option, i) => (
            <li
              key={option}
              role="option"
              aria-selected={i === active}
              data-option-active={i === active ? "" : undefined}
              className={`cursor-pointer px-3 py-1.5 ${
                i === active ? "bg-zinc-100" : "hover:bg-zinc-50"
              } ${fold(option) === fold(value) ? "font-medium" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                if (closeTimer.current) clearTimeout(closeTimer.current);
                choose(option);
              }}
              data-suggest-option={option}
            >
              {option}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
