"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cx, inputClass, inputDenseClass } from "./ui";
import {
  sortOptionsByLabel,
  typedOver,
  useActiveOptionInView,
} from "./option-list";
import { matchesWords, searchWords } from "@/lib/db/store";
import * as listPicker from "@/i18n/modules/list-picker";

/**
 * Quantas opções (sem contar a vazia) a lista pode ter e continuar a lista de
 * seleção simples; acima disso, vira a lista com busca (dono, 05/12/2026).
 */
export const SEARCH_SELECT_MIN = 5;

/** Uma opção lida do <select>. */
interface Opt {
  value: string;
  label: string;
  disabled: boolean;
  group: string | null;
}

/** Texto de um nó do React (o rótulo de uma <option>). */
function nodeText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return nodeText(node.props.children);
  return "";
}

/**
 * As opções escritas como filhos (<option>, <optgroup> e fragmentos), para
 * decidir já no servidor se a lista tem busca. `known` falso: algum filho é
 * um componente, e a contagem espera a lista pronta na tela.
 */
function childOptions(children: ReactNode, group: string | null = null) {
  const options: Opt[] = [];
  let known = true;
  Children.forEach(children, (child) => {
    if (!isValidElement<Record<string, unknown>>(child)) return;
    const props = child.props;
    if (child.type === "option") {
      const label = nodeText(props.children as ReactNode);
      options.push({
        value: props.value == null ? label : String(props.value),
        label,
        disabled: !!props.disabled,
        group,
      });
    } else if (child.type === "optgroup") {
      const inner = childOptions(
        props.children as ReactNode,
        String(props.label ?? ""),
      );
      options.push(...inner.options);
      known &&= inner.known;
    } else if (typeof child.type === "symbol") {
      // Fragmento.
      const inner = childOptions(props.children as ReactNode, group);
      options.push(...inner.options);
      known &&= inner.known;
    } else {
      known = false;
    }
  });
  return { options, known };
}

/** As opções como estão no <select> da tela. */
function domOptions(select: HTMLSelectElement): Opt[] {
  return Array.from(select.options).map((o) => ({
    value: o.value,
    label: (o.label || o.text).trim(),
    disabled: o.disabled,
    group:
      o.parentElement instanceof HTMLOptGroupElement
        ? o.parentElement.label
        : null,
  }));
}

const sameOptions = (a: Opt[], b: Opt[]) =>
  a.length === b.length &&
  a.every(
    (o, i) =>
      o.value === b[i].value &&
      o.label === b[i].label &&
      o.disabled === b[i].disabled &&
      o.group === b[i].group,
  );

/** Quantas opções de verdade (a vazia, "Todos" ou "Selecione", não conta). */
const realCount = (options: Opt[]) =>
  options.filter((o) => o.value !== "").length;

/** Classes de posição e largura: vão para o bloco, não para o campo. */
const OUTER =
  /^(?:[a-z0-9]+:)*(?:w-|min-w-|max-w-|flex-|shrink|grow|basis-|col-|row-|order-|self-|justify-self-|m[trblxy]?-|-m[trblxy]?-|hidden$|inline|block$|sr-only$)/;

function splitClasses(className: string | undefined) {
  const outer: string[] = [];
  const inner: string[] = [];
  for (const c of (className ?? "").split(/\s+/).filter(Boolean)) {
    (OUTER.test(c) ? outer : inner).push(c);
  }
  return { outer: outer.join(" "), inner: inner.join(" ") };
}

type Lang = "pt" | "en" | "zh";
const TEXTS: Record<Lang, Record<keyof typeof listPicker.pt, string>> = {
  pt: listPicker.pt,
  en: listPicker.en,
  zh: listPicker.zh,
};

/**
 * Lista de seleção do portal com busca (dono, 05/12/2026): no lugar do
 * <select> das listas que vêm do banco ou de uma API. Com mais de
 * `SEARCH_SELECT_MIN` opções:
 * - digitar filtra pelo que foi escrito em qualquer parte do texto da opção
 *   (palavras soltas, em qualquer ordem, sem acento nem caixa: a regra da
 *   Encomenda, `matchesWords`);
 * - a lista visível vem em ordem alfabética (a opção vazia fica no alto;
 *   com <optgroup>, a ordem vale dentro de cada grupo);
 * - ao andar com as setas, a lista rola junto com a opção em foco.
 * Com até 5 opções, continua o <select> de sempre.
 *
 * Os mesmos atributos do <select> (name, value/defaultValue, onChange,
 * required, form, data-*): o <select> continua na página, invisível sob o
 * campo, e é ele que vai no formulário. Escolher muda o valor dele e dispara
 * o "change" (o `onChange` de quem usa, o envio automático dos filtros e os
 * rascunhos seguem iguais); mudar o <select> por fora (testes, "Limpar" do
 * formulário) atualiza o campo.
 */
export function SearchSelect({
  className,
  dense,
  plain,
  children,
  ...props
}: ComponentProps<"select"> & {
  dense?: boolean;
  /** Só as classes de quem usa (sem o estilo padrão do campo). */
  plain?: boolean;
}) {
  const fromChildren = childOptions(children);
  const select = useRef<HTMLSelectElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const [options, setOptions] = useState<Opt[]>(fromChildren.options);
  const initialValue = String(
    props.value ??
      props.defaultValue ??
      fromChildren.options.find((o) => !o.disabled)?.value ??
      "",
  );
  const [value, setValue] = useState(initialValue);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [lang, setLang] = useState<Lang>("pt");
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const open = query !== null;
  const searchable = realCount(options) > SEARCH_SELECT_MIN;

  // Lê o <select> da tela: as opções (podem mudar com a página) e o valor
  // (controlado por quem usa, ou mudado por fora).
  const sync = () => {
    const el = select.current;
    if (!el) return;
    const now = domOptions(el);
    setOptions((prev) => (sameOptions(prev, now) ? prev : now));
    setValue(el.value);
  };
  useLayoutEffect(sync);
  useEffect(() => {
    const el = select.current;
    if (!el) return;
    const lang = document.documentElement.lang.slice(0, 2);
    setLang(lang === "en" || lang === "zh" ? lang : "pt");
    const observer = new MutationObserver(sync);
    observer.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    });
    // Sempre depois do evento, nunca dentro dele (06/12/2026): quando a
    // pessoa escolhe no <select> de verdade (lista com até 5 opções), o
    // navegador dispara "input" e depois "change". Ler o valor já no "input"
    // redesenhava o <select> controlado com o valor antigo de quem usa
    // (`value`) antes de o "change" chegar ao `onChange`, e a escolha se
    // perdia (País de origem da TS). Os testes não viam: o `selectOption`
    // dispara os dois eventos de uma vez.
    let later: ReturnType<typeof setTimeout> | undefined;
    const syncLater = () => {
      clearTimeout(later);
      later = setTimeout(sync, 0);
    };
    el.addEventListener("change", syncLater);
    el.addEventListener("input", syncLater);
    el.form?.addEventListener("reset", syncLater);
    const form = el.form;
    return () => {
      clearTimeout(later);
      observer.disconnect();
      el.removeEventListener("change", syncLater);
      el.removeEventListener("input", syncLater);
      form?.removeEventListener("reset", syncLater);
    };
    // O <select> é outro elemento quando a lista ganha ou perde a busca.
  }, [searchable]);

  const texts = TEXTS[lang];
  const current = options.find((o) => o.value === value);
  // Opção vazia desabilitada ("Selecione"): é o texto do campo vazio, não
  // uma opção da lista.
  const blankHint = options.find((o) => o.value === "" && o.disabled);
  const visible = sortOptionsByLabel(
    options.filter((o) => !(o.value === "" && o.disabled)),
    (o) => o.label,
    {
      groupOf: (o) => o.group,
      isBlank: (o) => o.value === "",
    },
  );
  const words = searchWords(query ?? "");
  const shown = words.length
    ? visible.filter((o) =>
        matchesWords([o.label, o.group].filter(Boolean).join(" "), words),
      )
    : visible;

  useActiveOptionInView(list, active, open);

  // A lista fica por cima de tudo (position: fixed), para não ser cortada
  // por tabelas e quadros com rolagem; abre para cima sem espaço embaixo.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = input.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom;
      const up = below < 220 && r.top > below;
      setPlace({
        position: "fixed",
        left: r.left,
        minWidth: r.width,
        maxWidth: Math.max(
          r.width,
          Math.min(480, window.innerWidth - r.left - 8),
        ),
        maxHeight: Math.max(120, Math.min(288, (up ? r.top : below) - 12)),
        ...(up
          ? { bottom: window.innerHeight - r.top + 4 }
          : { top: r.bottom + 4 }),
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  const choose = (option: Opt | undefined) => {
    setQuery(null);
    const el = select.current;
    if (!option || option.disabled || !el) return;
    if (el.value === option.value) return;
    el.value = option.value;
    setValue(option.value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const openList = () => {
    if (props.disabled) return;
    setQuery("");
    const i = visible.findIndex((o) => o.value === value);
    setActive(Math.max(i, 0));
  };

  // O que o campo mostra com a lista fechada: a escolha.
  const shownLabel =
    current && !(current.value === "" && current.disabled) ? current.label : "";

  const { outer, inner } = splitClasses(className);
  // O id (rótulo do Field) vai para o campo que a pessoa usa.
  const { id, ...selectProps } = props;
  const base = plain ? "" : dense ? inputDenseClass : inputClass;

  if (!searchable) {
    return (
      <select {...props} ref={select} className={cx(base, className)}>
        {children}
      </select>
    );
  }

  return (
    <span
      className={cx(
        "relative block min-w-0",
        /(^|\s)w-auto(\s|$)/.test(outer) && "inline-block",
        outer,
      )}
      data-search-select=""
    >
      <input
        ref={input}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={props["aria-label"] ?? props.title}
        aria-activedescendant={
          open && shown[active] ? `${listId}-${active}` : undefined
        }
        title={props.title}
        // Largura natural como a do <select>: a da opção mais longa (onde o
        // campo não ocupa a linha toda, como na barra vermelha).
        size={Math.min(
          40,
          Math.max(4, ...options.map((o) => o.label.length + 3)),
        )}
        autoComplete="off"
        disabled={props.disabled}
        placeholder={
          open ? texts["listPicker.typeMore"] : (blankHint?.label ?? "")
        }
        value={open ? (query ?? "") : shownLabel}
        className={cx(base, "w-full cursor-pointer pr-7", inner)}
        data-search-select-input=""
        // A lista abre pelo clique, pelas setas ou ao digitar, não pelo foco:
        // o foco que volta ao campo sozinho (o aviso que fecha, como o de
        // trocar o país com produtos no pedido) reabria a lista vazia e o
        // campo parecia sem a escolha (06/12/2026).
        onClick={() => {
          if (!open) openList();
        }}
        onChange={(e) => {
          // Texto que chega com a lista fechada sem passar pelo teclado
          // (colar pelo menu, ditado, teclado do celular): o campo ainda
          // mostrava a escolha, então só o que entrou vira a busca.
          setQuery(
            open ? e.target.value : typedOver(e.target.value, shownLabel),
          );
          setActive(0);
        }}
        onPaste={(e) => {
          if (open || props.disabled) return;
          e.preventDefault();
          setQuery(e.clipboardData.getData("text").trim());
          setActive(0);
        }}
        onBlur={() => setQuery(null)}
        onKeyDown={(e) => {
          // Lista fechada (o campo mostra a escolha): digitar abre a busca
          // começando pela letra digitada, não no fim do texto da escolha.
          if (
            !open &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            (e.key.length === 1 || e.key === "Backspace")
          ) {
            e.preventDefault();
            openList();
            // A busca começa na 1ª opção do que foi digitado (a posição da
            // escolha atual pode nem existir na lista filtrada); o espaço só
            // abre a lista, como no <select>.
            if (e.key.length === 1 && e.key !== " ") {
              setQuery(e.key);
              setActive(0);
            }
            return;
          }
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) return openList();
            setActive((i) => Math.min(i + 1, Math.max(shown.length - 1, 0)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return openList();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "PageDown" && open) {
            e.preventDefault();
            setActive((i) => Math.min(i + 8, Math.max(shown.length - 1, 0)));
          } else if (e.key === "PageUp" && open) {
            e.preventDefault();
            setActive((i) => Math.max(i - 8, 0));
          } else if (e.key === "Home" && open && !query) {
            e.preventDefault();
            setActive(0);
          } else if (e.key === "End" && open && !query) {
            e.preventDefault();
            setActive(Math.max(shown.length - 1, 0));
          } else if (e.key === "Enter") {
            // Lista aberta: Enter escolhe (não envia o formulário).
            if (open) {
              e.preventDefault();
              choose(shown[active]);
            }
          } else if (e.key === "Escape") {
            if (open) {
              e.preventDefault();
              setQuery(null);
            }
          }
        }}
      />
      {/* O <select> de verdade, depois do campo (o rótulo em volta liga ao
          campo): vai no formulário e recebe o "change". */}
      <select
        {...selectProps}
        ref={select}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
      >
        {children}
      </select>
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 8l5 5 5-5" />
      </svg>
      {open && place ? (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          style={place}
          // Dentro de um <label> (o Field), o clique na lista passaria para o
          // campo: ele ganha o foco de novo e a lista reabre vazia logo
          // depois da escolha, como se nada tivesse sido escolhido.
          onClick={(e) => e.preventDefault()}
          className="z-50 overflow-y-auto rounded-md border border-zinc-200 bg-white py-1 text-left text-[13px] text-zinc-800 shadow-lg"
          data-search-select-list=""
        >
          {shown.length ? (
            shown.map((option, i) => [
              option.group && option.group !== shown[i - 1]?.group ? (
                <li
                  key={`g:${option.group}:${i}`}
                  role="presentation"
                  className="px-3 pb-0.5 pt-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400"
                >
                  {option.group}
                </li>
              ) : null,
              <li
                key={`${option.group ?? ""}:${option.value}:${i}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={option.value === value}
                aria-disabled={option.disabled || undefined}
                data-option-active={i === active ? "" : undefined}
                data-search-select-option={option.value}
                // O toque não tira o foco do campo antes do clique.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => {
                  choose(option);
                  input.current?.blur();
                }}
                className={cx(
                  "flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5",
                  option.value === "" && "text-zinc-500",
                  option.disabled && "cursor-not-allowed opacity-50",
                  i === active && "bg-brand-50 text-brand-800",
                  option.value === value && "font-semibold",
                )}
              >
                <span className="min-w-0 break-words">{option.label}</span>
                {option.value === value ? (
                  <span aria-hidden className="text-brand-700">
                    ✓
                  </span>
                ) : null}
              </li>,
            ])
          ) : (
            <li className="px-3 py-2 text-zinc-500" role="presentation">
              {texts["listPicker.none"]}
            </li>
          )}
        </ul>
      ) : null}
    </span>
  );
}
