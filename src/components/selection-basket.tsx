"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { refuseSelectionItemsAction } from "@/app/app/actions/booking-lots";

/*
 * Seleção de itens (aba Itens): a cesta dos itens marcados para agrupar.
 * Cada linha tem uma caixa `input[data-basket-item]`; a do cabeçalho
 * (`input[data-basket-all]`) marca ou desmarca todas as da tela (o que o
 * filtro e a busca mostram). A cesta fica guardada nesta aba do navegador:
 * dá para buscar outra coisa e continuar marcando. "Agrupar" abre a aba
 * Seleção com os itens marcados, de vários fornecedores, para comparar.
 * Gravada a escolha, os itens dela saem da cesta (`BasketRelease`): sem
 * isso, o próximo "Agrupar" levava junto os itens da escolha anterior, que
 * já estão numa Consulta, e gravar virava a revisão daquela escolha
 * (cancelando o item dela) em vez de abrir a nova (08/12/2026).
 * "Recusar" (dono, 08/12/2026) tira os marcados da lista sem escolha: vão
 * para a aba Recusados, de onde voltam por "Voltar para a seleção".
 */

const KEY = "wm.selection.basket";
const MAX = 60;

function read(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function write(ids: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Sem armazenamento (aba privada): a cesta vale só até recarregar.
  }
}

/** Tira da cesta os itens dados (os da escolha que acabou de ser gravada). */
export function dropFromBasket(ids: readonly string[]) {
  if (!ids.length) return;
  const gone = new Set(ids);
  write(read().filter((id) => !gone.has(id)));
}

/**
 * No formulário da aba Seleção: ao gravar a escolha ("Gravar escolha" ou
 * "Gravar e gerar com IA"), os itens do grupo (o campo `group`) saem da
 * cesta. Se a gravação falhar, a tela volta com o grupo no endereço.
 */
export function BasketRelease({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const onSubmit = () => {
      const field = form.elements.namedItem("group");
      const value = field instanceof HTMLInputElement ? field.value : "";
      dropFromBasket(value.split(",").filter(Boolean));
    };
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, [formId]);
  return null;
}

export function SelectionBasket({
  labels,
  pageKey,
  refuseLabels,
}: {
  /** Muda quando a lista muda (busca, filtro): as caixas novas são marcadas de novo. */
  pageKey: string;
  labels: {
    /** "{n} itens marcados" */
    count: string;
    group: string;
    clear: string;
    /** "Até {max} itens por grupo" */
    limit: string;
  };
  /** Sem ele, a cesta não recusa. */
  refuseLabels?: {
    action: string;
    pending: string;
    /** Pergunta antes; "{n}" = quantos. */
    ask: string;
    offline: string;
  };
}) {
  const router = useRouter();
  const [refusing, startRefuse] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const idsRef = useRef<string[]>([]);
  const mounted = useRef(false);

  useEffect(() => {
    const boxes = () => [
      ...document.querySelectorAll<HTMLInputElement>("input[data-basket-item]"),
    ];
    const all = () =>
      document.querySelector<HTMLInputElement>("input[data-basket-all]");
    const sync = (next: string[]) => {
      idsRef.current = next;
      setIds(next);
      write(next);
      const set = new Set(next);
      const list = boxes();
      for (const b of list) b.checked = set.has(b.value);
      const head = all();
      if (head) {
        const on = list.filter((b) => b.checked).length;
        head.checked = list.length > 0 && on === list.length;
        head.indeterminate = on > 0 && on < list.length;
      }
    };
    // Na primeira montagem, vale também o que foi marcado antes de a página
    // ficar pronta (conexão lenta): sem isto a caixa marcada desmarcava.
    const initial = new Set(read());
    if (!mounted.current) {
      mounted.current = true;
      const list = boxes();
      if (all()?.checked) for (const b of list) initial.add(b.value);
      for (const b of list) if (b.checked) initial.add(b.value);
    }
    sync([...initial].slice(0, MAX));
    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement | null;
      if (!el) return;
      if (el.matches("input[data-basket-all]")) {
        const visible = boxes().map((b) => b.value);
        const current = new Set(idsRef.current);
        if (el.checked) for (const v of visible) current.add(v);
        else for (const v of visible) current.delete(v);
        sync([...current].slice(0, MAX));
      } else if (el.matches("input[data-basket-item]")) {
        const current = idsRef.current.filter((v) => v !== el.value);
        if (el.checked) current.push(el.value);
        sync(current.slice(0, MAX));
      }
    };
    document.addEventListener("change", onChange);
    return () => document.removeEventListener("change", onChange);
  }, [pageKey]);

  function clear() {
    write([]);
    idsRef.current = [];
    setIds([]);
    setError(null);
    for (const b of document.querySelectorAll<HTMLInputElement>(
      "input[data-basket-item], input[data-basket-all]",
    )) {
      b.checked = false;
      b.indeterminate = false;
    }
  }

  if (!ids.length) return null;
  return (
    <div
      className="sticky bottom-3 z-20 mx-auto flex w-fit flex-wrap items-center gap-3 rounded-full border border-brand-200 bg-white px-4 py-2 text-sm shadow-lg"
      data-selection-basket={ids.length}
    >
      <span className="font-medium text-zinc-800">
        {labels.count.replace("{n}", String(ids.length))}
      </span>
      {ids.length >= MAX ? (
        <span className="text-xs text-amber-700">
          {labels.limit.replace("{max}", String(MAX))}
        </span>
      ) : null}
      <button
        type="button"
        onClick={() =>
          router.push(
            `/app/booking/selection?tab=selection&ids=${encodeURIComponent(ids.join(","))}`,
          )
        }
        className="rounded-full bg-brand-600 px-4 py-1.5 font-semibold text-white hover:bg-brand-700"
        data-selection-group
      >
        {labels.group}
      </button>
      {refuseLabels ? (
        <button
          type="button"
          disabled={refusing}
          aria-busy={refusing}
          onClick={() => {
            if (
              !window.confirm(
                refuseLabels.ask.replace("{n}", String(ids.length)),
              )
            )
              return;
            setError(null);
            startRefuse(async () => {
              try {
                const result = await refuseSelectionItemsAction(ids);
                if (!result.ok) return setError(result.message);
                clear();
                router.refresh();
              } catch {
                setError(refuseLabels.offline);
              }
            });
          }}
          className="rounded-full border border-red-200 px-4 py-1.5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          data-selection-refuse
        >
          {refusing ? refuseLabels.pending : refuseLabels.action}
        </button>
      ) : null}
      <button
        type="button"
        onClick={clear}
        className="rounded-full px-3 py-1.5 font-medium text-zinc-600 hover:bg-zinc-100"
        data-selection-basket-clear
      >
        {labels.clear}
      </button>
      {error ? (
        <span className="text-xs text-red-700" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
