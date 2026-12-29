"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useSyncExternalStore, type ReactNode } from "react";
import {
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
  PAGE_SIZE_COOKIE,
  parsePageSize,
  type PageSize,
} from "@/lib/table-tools";

/*
 * O rodapé de página de toda tabela (dono, 21/12/2026; docs/ARQUITETURA.md,
 * "Paginação igual em toda tabela", padrão P2): "Linhas por página" (15, 25
 * ou 50), "16–30 de 42" e ‹ ›, num desenho só. Usam a peça a tabela do
 * navegador (`TableTools`), a lista feita no servidor (`ServerPager`) e as
 * telas que filtram sozinhas (Pedidos, Mesa do NCM).
 *
 * A escolha de linhas por página é uma só, para todas as tabelas: fica num
 * cookie do aparelho (`wm_page_size`), que o servidor também lê
 * (`currentPageSize`, src/lib/page-size.ts). Sem cookie (aba anônima), vale
 * enquanto a tela está aberta.
 */

let memoryPageSize: PageSize | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readPageSize(): PageSize {
  if (memoryPageSize) return memoryPageSize;
  const saved = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${PAGE_SIZE_COOKIE}=`));
  return parsePageSize(saved?.slice(PAGE_SIZE_COOKIE.length + 1));
}

export function savePageSize(size: PageSize) {
  memoryPageSize = size;
  document.cookie = `${PAGE_SIZE_COOKIE}=${size}; path=/; max-age=31536000; samesite=lax`;
  listeners.forEach((listener) => listener());
}

/** Linhas por página escolhidas neste aparelho (a tela acompanha a troca). */
export function usePageSize(): PageSize {
  return useSyncExternalStore(subscribe, readPageSize, () => DEFAULT_PAGE_SIZE);
}

/** Para onde ‹ e › levam: um endereço, uma função, ou nada (desligado). */
export type PagerStep = string | (() => void) | null;

const STEP =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-base leading-none text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40";

function Step({
  to,
  label,
  children,
  ...rest
}: {
  to: PagerStep;
  label: string;
  children: ReactNode;
} & { [key: `data-${string}`]: boolean }) {
  if (typeof to === "string")
    return (
      <Link
        href={to}
        aria-label={label}
        title={label}
        className={STEP}
        {...rest}
      >
        {children}
      </Link>
    );
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={!to}
      onClick={to ?? undefined}
      className={STEP}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Pager({
  kind,
  range,
  size,
  onSize,
  prev,
  next,
  labels,
}: {
  /** De quem é o rodapé (`data-pager`): a tabela, o servidor ou a tela. */
  kind: string;
  /** "16–30 de 42", já escrito. */
  range: string;
  /** Linhas por página em uso; ausente = sem a escolha (não é tabela). */
  size?: PageSize;
  /**
   * Depois de trocar as linhas por página: o endereço da primeira página da
   * lista do servidor, ou o que a tela faz (voltar à primeira página).
   */
  onSize?: string | (() => void);
  prev: PagerStep;
  next: PagerStep;
  labels: { perPage: string; prev: string; next: string };
}) {
  const router = useRouter();
  return (
    <div
      className="mt-2 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-[13px] text-zinc-600"
      data-pager={kind}
    >
      {size ? (
        <label className="flex items-center gap-2">
          {labels.perPage}
          <select
            value={size}
            onChange={(event) => {
              savePageSize(parsePageSize(event.target.value));
              if (typeof onSize === "function") onSize();
              else if (onSize)
                startTransition(() => {
                  router.replace(onSize, { scroll: false });
                  // O mesmo endereço com outra escolha: lê de novo.
                  router.refresh();
                });
            }}
            className="rounded-md border border-zinc-300 bg-white px-1.5 py-1 text-[13px]"
            data-pager-size
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <span data-pager-range>{range}</span>
      <span className="flex items-center gap-1">
        <Step to={prev} label={labels.prev} data-pager-prev>
          ‹
        </Step>
        <Step to={next} label={labels.next} data-pager-next>
          ›
        </Step>
      </span>
    </div>
  );
}
