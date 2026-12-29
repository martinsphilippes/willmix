import type { ReactNode } from "react";
import { cx } from "./ui";

/*
 * A barra de Salvar fixa no pé, uma só em todo o portal (dono, 21/12/2026;
 * docs/ARQUITETURA.md, "Barra de Salvar fixa no pé", padrão P6): o botão que
 * grava o formulário comprido fica sempre à vista, no fim da tela, com o que
 * ele grava escrito à esquerda. No celular, os botões ocupam a largura toda,
 * ao alcance do polegar. Fora do <form> (abaixo dos quadros que têm
 * formulário próprio), o botão se liga a ele pelo `form`.
 */

type DataAttrs = { [key: `data-${string}`]: string | undefined };

/** Onde a barra está: a tela, um quadro (`Card`) ou o pé de um painel lateral. */
const PLACE = {
  page: "sticky bottom-0 z-10 -mx-4 mt-4 px-4 shadow-[0_-4px_12px_-6px_rgba(0,0,0,0.15)] sm:mx-0 sm:rounded-t-lg sm:border sm:border-b-0",
  card: "sticky bottom-0 z-10 -mx-3.5 mt-3 px-3.5 shadow-[0_-4px_12px_-6px_rgba(0,0,0,0.15)] sm:-mx-4 sm:px-4",
  // O painel já prende o pé dele: a barra só segue o desenho.
  panel: "px-4 sm:px-5",
} as const;

export function SaveBar({
  hint,
  start,
  above,
  place = "page",
  className,
  children,
  ...data
}: {
  /** O que o Salvar grava ("Grava todas as abas"); no celular, some. */
  hint?: ReactNode;
  /** No lugar do texto: o estado do envio, o rascunho salvo, o alvo. */
  start?: ReactNode;
  /** Acima dos botões, na largura toda (a prévia do que vai mudar). */
  above?: ReactNode;
  place?: keyof typeof PLACE;
  className?: string;
  /** Os botões; o que grava por último, à direita. */
  children: ReactNode;
} & DataAttrs) {
  return (
    <div
      className={cx(
        "flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-zinc-200 bg-white/95 py-3 backdrop-blur print:hidden",
        PLACE[place],
        className,
      )}
      data-save-bar=""
      {...data}
    >
      {above}
      {start ??
        (hint ? (
          <span className="hidden text-xs text-zinc-500 sm:inline">{hint}</span>
        ) : null)}
      <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto [&>button]:flex-1 [&>button]:py-3 sm:[&>button]:flex-none sm:[&>button]:py-2">
        {children}
      </div>
    </div>
  );
}
